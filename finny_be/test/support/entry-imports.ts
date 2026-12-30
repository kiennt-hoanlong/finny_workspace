import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportFaultCode,
  EEntryImportFileIssueCode,
  EEntryImportMarkCode,
  EEntryImportMergeRefusal,
  EEntryImportReminderCode,
  EEntryImportUnkeptReason,
  EEntrySide,
  ENTRY_IMPORT_FILE_FIELD,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  EPermissionAction,
  foldSearchText,
  IEntryImportCheckRef,
  IEntryImportChoices,
  IEntryImportFileIssue,
  IEntryImportReview,
  IWorkingCompany,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { Account, AccountingPeriod, CompanyRole } from '@prisma/client';
import writeXlsxFile, { Cell, CellObject } from 'write-excel-file/node';
import { z } from 'zod';
import { toDateColumn } from '../../src/database/date-column';
import { createCompany, createUser, grantRole } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';
import { IClerk, registerClerk } from './journal-books';
import { MISA_LOOKUP_SEED } from './misa-accounts';
import { addEmployees, addStandardChart } from './payroll-imports';
import { codedRefSchema } from './schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/** The answers of the routes of UC 4.17 against the contract of @finny/shared, as strict objects. */
export const entryImportCheckRefSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
}) satisfies z.ZodType<IEntryImportCheckRef>;

const paramsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);
const rowNoSchema = z.number().int().min(2);

const findingSchema = <TCode extends string>(code: z.ZodType<TCode>) =>
  z.strictObject({ rowNo: rowNoSchema, code, params: paramsSchema });

export const entryImportReviewSchema = z.strictObject({
  id: z.uuid(),
  fileName: z.string(),
  fromMonth: z.string().nullable(),
  toMonth: z.string().nullable(),
  rowCount: z.number().int().positive(),
  documentCount: z.number().int().positive(),
  entryCount: z.number().int().nonnegative(),
  asks: z.array(
    z.strictObject({
      code: z.enum(EEntryImportAskCode),
      accountCode: z.string().nullable(),
      accountName: z.string().nullable(),
      suggestedCode: z.string().nullable(),
      rows: z.array(
        z.strictObject({
          rowNo: rowNoSchema,
          side: z.enum(EEntrySide),
          documentNumber: z.string().nullable(),
          amount: z.number().int().positive(),
          account: codedRefSchema.nullable(),
        }),
      ),
      isAnswered: z.boolean(),
    }),
  ),
  duplicates: z.array(
    z.strictObject({
      rowNo: rowNoSchema,
      documentNumber: z.string(),
      voucherTypeName: z.string(),
      year: z.number().int(),
      postedEntryNumbers: z.array(z.string()),
      drafts: z.array(
        z.strictObject({
          id: z.uuid(),
          importFileName: z.string().nullable(),
          documentDate: z.iso.date(),
          postingDate: z.iso.date(),
          totalAmount: z.number().int().positive().nullable(),
          refusal: z.enum(EEntryImportMergeRefusal).nullable(),
        }),
      ),
      mergedInto: z.uuid().nullable(),
    }),
  ),
  reminders: z.array(findingSchema(z.enum(EEntryImportReminderCode))),
  unkeptChoices: z.array(
    z.strictObject({
      reason: z.enum(EEntryImportUnkeptReason),
      misaAccountCode: z.string(),
      accountCode: z.string().nullable(),
      companyName: z.string().nullable(),
    }),
  ),
  unusedValues: z.array(
    z.strictObject({
      column: z.enum(EEntryImportColumn),
      accountCodes: z.array(z.string()),
      rows: z.array(z.strictObject({ rowNo: rowNoSchema, value: z.string() })),
    }),
  ),
  marks: z.array(findingSchema(z.enum(EEntryImportMarkCode))),
  skipped: z.array(
    z.strictObject({
      documentNumber: z.string().nullable(),
      rowNos: z.array(rowNoSchema).min(1),
      faults: z.array(findingSchema(z.enum(EEntryImportFaultCode))).min(1),
    }),
  ),
}) satisfies z.ZodType<IEntryImportReview>;

export const entryImportCheckAnswerSchema = z.union([
  z.strictObject({ entryImportId: z.null(), review: entryImportReviewSchema }),
  z.strictObject({ entryImportId: z.uuid(), review: z.null() }),
]);

/** The body of `ENTRY_IMPORT_FILE_INVALID`. */
export const entryFileRefusalSchema = z.looseObject({
  code: z.string(),
  details: z.tuple([
    z.strictObject({
      code: z.enum(EEntryImportFileIssueCode),
      params: paramsSchema,
    }) satisfies z.ZodType<IEntryImportFileIssue>,
  ]),
});

/** A `CellObject` for what Excel keeps besides a value: a formula, a day. */
type TEntryCell = string | number | CellObject;

export type TEntryCells = Partial<Record<EEntryImportColumn, TEntryCell>>;

/** Row 2 of the example of the use case: 20 million paid to DT00125 from VCB-MD. */
export const PC00001: TEntryCells = {
  documentDate: '05/07/2025',
  documentNumber: 'PC00001',
  voucherType: 'Phiếu chi',
  description: 'Trả tiền hàng tháng 7',
  misaDebitAccount: '331',
  misaCreditAccount: '1121',
  amount: 20_000_000,
  debitParty: 'DT00125',
  creditFundSource: 'VCB-MD',
};

/** Rows 3 and 4 of it: 11 million sold to DT00200, whose tax goes to an account no line takes. */
export const HD00001: readonly TEntryCells[] = [
  {
    documentDate: '10/07/2025',
    documentNumber: 'HD00001',
    voucherType: 'Hóa đơn bán',
    description: 'Bán hàng tháng 7',
    misaDebitAccount: '131',
    misaCreditAccount: '5111',
    amount: 10_000_000,
    debitParty: 'DT00200',
  },
  {
    documentDate: '10/07/2025',
    documentNumber: 'HD00001',
    voucherType: 'Hóa đơn bán',
    description: 'Bán hàng tháng 7',
    misaDebitAccount: '131',
    misaCreditAccount: '333',
    amount: 1_000_000,
    debitParty: 'DT00200',
  },
];

const cellOf = (cell: TEntryCell | undefined): Cell => {
  if (cell === undefined) return null;
  return typeof cell === 'object' ? cell : { value: cell };
};

const HEADERS = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header, isRequired = false }) =>
  isRequired ? `${header}*` : header,
);

/** The rows as an accountant would type them into the template; `leaveOut`: columns it lacks. */
export const composeEntrySheet = (
  rows: readonly TEntryCells[],
  leaveOut: readonly EEntryImportColumn[] = [],
): Cell[][] => {
  const kept = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column }, index) => ({ column, index })).filter(
    ({ column }) => !leaveOut.includes(column),
  );
  return [
    kept.map(({ index }) => cellOf(HEADERS[index])),
    ...rows.map((row) => kept.map(({ column }) => cellOf(row[column]))),
  ];
};

export const composeEntryFile = (rows: readonly TEntryCells[]): Promise<Buffer> =>
  writeXlsxFile([{ sheet: 'Sổ nhật ký chung', data: composeEntrySheet(rows) }]).toBuffer();

/** Nothing chosen yet. */
export const NO_CHOICES: IEntryImportChoices = {
  misaAccounts: [],
  accounts: [],
  rows: [],
  merges: [],
};

/** Mindra as it catches up: on Finny since July 2025, with whoever and whatever its files name. */
export interface IEntryImportBooks {
  company: IWorkingCompany;
  /** By month, all open: 2025-07, 2025-08, 2025-12 and 2026-01. */
  periods: ReadonlyMap<string, AccountingPeriod>;
  /** By code. */
  accounts: ReadonlyMap<string, Account>;
  /** By code: DT00125, DT00200. */
  partnerIds: ReadonlyMap<string, string>;
  /** By code: VCB-MD and TCB-MD in dong on 1121, VCB-USD on 1122. */
  fundSourceIds: ReadonlyMap<string, string>;
  /** Holds every FIN-13 cell. */
  accountant: IClerk;
}

const LOOKUP_FILE = path.join(
  __dirname,
  '../../prisma/migrations',
  MISA_LOOKUP_SEED,
  'migration.sql',
);

const addPeriods = async (
  app: ITestApp,
  companyId: string,
  year: number,
  months: readonly number[],
): Promise<[string, AccountingPeriod][]> => {
  const { id: fiscalYearId } = await app.prisma.fiscalYear.create({
    data: {
      companyId,
      year,
      startDate: toDateColumn(`${year}-01-01`),
      endDate: toDateColumn(`${year}-12-31`),
    },
  });
  const periods: [string, AccountingPeriod][] = [];
  for (const number of months) {
    const month = `${year}-${String(number).padStart(2, '0')}`;
    const lastDay = new Date(Date.UTC(year, number, 0)).getUTCDate();
    const period = await app.prisma.accountingPeriod.create({
      data: {
        companyId,
        fiscalYearId,
        number,
        startDate: toDateColumn(`${month}-01`),
        endDate: toDateColumn(`${month}-${lastDay}`),
      },
    });
    periods.push([month, period]);
  }
  return periods;
};

interface IFundSourceOwner {
  companyId: string;
  custodianUserId: string;
}

/** A bank account in use; answers its id. */
export const addFundSource = async (
  app: ITestApp,
  owner: IFundSourceOwner,
  { code, ...source }: { code: string; currencyCode: string; accountId: string },
): Promise<string> => {
  const bank = await app.prisma.bank.findUniqueOrThrow({ where: { code: 'VCB' } });
  const count = await app.prisma.cashSource.count();
  const { id } = await app.prisma.cashSource.create({
    data: {
      ...owner,
      ...source,
      code,
      name: `Tài khoản ${code}`,
      kind: 'BANK',
      bankId: bank.id,
      accountNumber: `00110012345${count}`,
      status: 'ACTIVE',
    },
  });
  return id;
};

const addFundSources = async (
  app: ITestApp,
  owner: IFundSourceOwner,
  accountIds: Record<'dong' | 'dollar', string>,
): Promise<[string, string][]> => {
  await app.prisma.currency.create({ data: { code: 'USD', name: 'Đô la Mỹ', decimals: 2 } });
  const added: [string, string][] = [];
  for (const [code, currencyCode, accountId] of [
    ['VCB-MD', 'VND', accountIds.dong],
    ['TCB-MD', 'VND', accountIds.dong],
    ['VCB-USD', 'USD', accountIds.dollar],
  ] as const) {
    added.push([code, await addFundSource(app, owner, { code, currencyCode, accountId })]);
  }
  return added;
};

const addExpenseItems = async (app: ITestApp): Promise<void> => {
  await app.prisma.expenseItem.createMany({
    data: (
      [
        ['LUONG', 'Lương và các khoản trích theo lương'],
        ['CP-THUE', 'Thuê văn phòng'],
      ] as const
    ).map(([code, name]) => ({
      code,
      name,
      nameFold: foldSearchText(name),
      level: 1,
      nature: 'DIRECT_SERVICE',
      costElement: 'DIRECT_LABOR',
      status: 'ACTIVE',
      isSystem: code === 'LUONG',
    })),
  });
};

/**
 * Before each test, after the reset: the chart and the lookup table of FIN-02 as every Finny has
 * them, which a made-up one would hide the refusals of (333 takes no line, 33311 does).
 */
export const openEntryImportBooks = async (app: ITestApp): Promise<IEntryImportBooks> => {
  const company = await createCompany(app, {
    name: 'Mindra',
    firstPeriodStart: toDateColumn('2025-07-01'),
  });
  const chief = await createUser(app, { defaultCompanyId: company.id });
  await grantRole(app, chief.id, company.id, CompanyRole.CHIEF_ACCOUNTANT);
  await app.prisma.company.update({
    where: { id: company.id },
    data: { chiefAccountantId: chief.id },
  });
  const periods = new Map([
    ...(await addPeriods(app, company.id, 2025, [7, 8, 12])),
    ...(await addPeriods(app, company.id, 2026, [1])),
  ]);
  await addStandardChart(app);
  await app.prisma.$executeRawUnsafe(readFileSync(LOOKUP_FILE, 'utf8'));
  const accounts = new Map(
    (await app.prisma.account.findMany()).map((account) => [account.code, account]),
  );
  const accountIdOf = (code: string): string => accounts.get(code)?.id ?? '';
  await addExpenseItems(app);
  const department = await app.prisma.department.create({
    data: { companyId: company.id, code: 'KT', name: 'Phòng Kế toán' },
  });
  await addEmployees(app, { companyId: company.id, departmentId: department.id }, ['NV012']);
  const accountant = await registerClerk(app, company, CompanyRole.ACCOUNTANT, [
    View,
    Create,
    Update,
    Delete,
    Post,
    AmendPosted,
  ]);
  const partnerIds = new Map<string, string>();
  for (const [code, name] of [
    ['DT00125', 'Công ty Sông Hồng'],
    ['DT00200', 'Công ty Minh An'],
  ] as const) {
    const { id } = await app.prisma.partner.create({
      data: {
        code,
        name,
        isSupplier: true,
        isCustomer: true,
        createdById: accountant.userId,
        updatedById: accountant.userId,
      },
    });
    partnerIds.set(code, id);
  }
  return {
    company,
    periods,
    accounts,
    partnerIds,
    fundSourceIds: new Map(
      await addFundSources(
        app,
        { companyId: company.id, custodianUserId: chief.id },
        { dong: accountIdOf('1121'), dollar: accountIdOf('1122') },
      ),
    ),
    accountant,
  };
};

/** The routes are limited by address: each call comes from its own, as from people in many places. */
let callSerial = 0;
const nextAddress = (): string => {
  callSerial += 1;
  return `10.9.${Math.floor(callSerial / 250)}.${(callSerial % 250) + 1}`;
};

const envelopeSchema = z.looseObject({ data: z.unknown().optional(), code: z.string().optional() });

/** The routes of the catch-up entry imports, as `clerk` calls them. */
export const entryImportApi = (app: ITestApp, clerk: IClerk) => {
  const headers = {
    Authorization: `Bearer ${clerk.token}`,
    [WORKING_COMPANY_HEADER]: clerk.companyId,
  };
  /** `bytes: null` sends the form without a file. */
  const upload = async (
    bytes: Buffer | null,
    fileName = 'so-nhat-ky-chung-07-2025.xlsx',
  ): Promise<IReply> => {
    const form = new FormData();
    if (bytes !== null) {
      form.set(ENTRY_IMPORT_FILE_FIELD, new Blob([new Uint8Array(bytes)]), fileName);
    }
    const response = await fetch(`${app.baseUrl}/entry-imports/checks`, {
      method: 'POST',
      headers: { ...headers, 'X-Forwarded-For': nextAddress() },
      body: form,
    });
    const body: unknown = await response.json();
    const { data, code } = envelopeSchema.parse(body);
    return { status: response.status, data, code, body };
  };
  const review = (checkId: string, choices: object = NO_CHOICES): Promise<IReply> =>
    app.api.post(`/entry-imports/checks/${checkId}/review`, {
      token: clerk.token,
      companyId: clerk.companyId,
      ip: nextAddress(),
      body: choices,
    });
  return {
    upload,
    review,
    template: (): Promise<Response> => fetch(`${app.baseUrl}/entry-imports/template`, { headers }),
  };
};
