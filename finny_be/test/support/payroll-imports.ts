import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  EJournalEntryStatus,
  EPayrollFileIssueCode,
  EPayrollImportAccount,
  EPayrollImportColumn,
  EPayrollImportMarkCode,
  EPayrollImportSkipReason,
  EPayrollImportStatus,
  EPermissionAction,
  ICancelledPayrollImport,
  ICancelPayrollImportInput,
  IPayrollFileIssue,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPayrollImportEntryAmounts,
  IPayrollImportErrorRows,
  IPayrollImportMark,
  IPayrollImportSkipReason,
  IPostedPayrollImport,
  IWorkingCompany,
  PAYROLL_IMPORT_AMOUNT_COLUMNS,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MONTH_FIELD,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { Account, AccountingPeriod, CompanyRole, VoucherType } from '@prisma/client';
import writeXlsxFile, { CellObject } from 'write-excel-file/node';
import { z } from 'zod';
import { toDateColumn } from '../../src/database/date-column';
import { parseCsv, toSeedAccounts } from '../../src/modules/accounts/account-seed.rules';
import { createCompany, createUser, grantRole } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';
import { IClerk, registerClerk } from './journal-books';
import { journalIssueSchema } from './journal-schemas';
import { codedRefSchema } from './schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

/** The answers of routes 8.1 to 8.11 against the contract of @finny/shared, as strict objects. */
const userRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });
const paramsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.null(), z.array(z.string())]),
);
const countSchema = z.number().int().nonnegative();
const amountSchema = z.number().int().nonnegative();

export const payrollImportSchema = z.strictObject({
  id: z.uuid(),
  salaryMonth: z.string().regex(/^\d{4}-\d{2}$/),
  fileName: z.string(),
  createdBy: userRefSchema,
  createdAt: z.iso.datetime(),
  employeeCount: countSchema,
  skippedCount: countSchema,
  entryCount: countSchema,
  draftCount: countSchema,
  status: z.enum(EPayrollImportStatus),
  totalAmount: amountSchema.nullable(),
  payrollMasked: z.boolean(),
  version: countSchema,
}) satisfies z.ZodType<IPayrollImport>;

const skipReasonSchema = z.strictObject({
  code: z.enum(EPayrollImportSkipReason),
  field: z.enum(EPayrollImportColumn).optional(),
  params: paramsSchema.optional(),
}) satisfies z.ZodType<IPayrollImportSkipReason>;

const markSchema = z.strictObject({
  entryId: z.uuid(),
  lineNo: z.number().int().positive(),
  employeeCode: z.string().nullable(),
  code: z.enum(EPayrollImportMarkCode),
  params: paramsSchema,
  canDismiss: z.boolean(),
}) satisfies z.ZodType<IPayrollImportMark>;

const entryAmountsSchema = z.strictObject({
  salary: amountSchema.nullable(),
  allowance: amountSchema.nullable(),
  employeeInsurance: amountSchema,
  personalIncomeTax: amountSchema,
  netPay: amountSchema,
}) satisfies z.ZodType<IPayrollImportEntryAmounts>;

export const payrollImportDetailSchema = payrollImportSchema.extend({
  columnTotals: z.record(z.enum(PAYROLL_IMPORT_AMOUNT_COLUMNS), z.number().int()).nullable(),
  entryTotals: entryAmountsSchema.nullable(),
  skipped: z.array(
    z.strictObject({
      lineNo: z.number().int().positive(),
      employeeCode: z.string(),
      jobTitle: z.string().nullable(),
      reasons: z.array(skipReasonSchema).min(1),
      reason: z.enum(EPayrollImportSkipReason),
    }),
  ),
  marks: z.array(markSchema),
  hasEntryImport: z.boolean(),
  postedBy: userRefSchema.nullable(),
  postedAt: z.iso.datetime().nullable(),
  cancelledBy: userRefSchema.nullable(),
  cancelledAt: z.iso.datetime().nullable(),
  cancelReason: z.string().nullable(),
}) satisfies z.ZodType<IPayrollImportDetail>;

export const payrollImportEntrySchema = z.strictObject({
  id: z.uuid(),
  lineNo: z.number().int().positive().nullable(),
  entryNumber: z.string().nullable(),
  postingDate: z.iso.date(),
  status: z.enum(EJournalEntryStatus),
  employee: codedRefSchema.nullable(),
  description: z.string().nullable(),
  amounts: entryAmountsSchema.nullable(),
  totalAmount: z.number().int().positive().nullable(),
  payrollMasked: z.boolean(),
}) satisfies z.ZodType<IPayrollImportEntry>;

const numberRangeSchema = z.strictObject({ first: z.string(), last: z.string() });

export const postedPayrollImportSchema = z.strictObject({
  payrollImport: payrollImportSchema,
  postedCount: z.number().int().positive(),
  entryNumbers: numberRangeSchema,
  documentNumbers: numberRangeSchema.nullable(),
  issues: z.array(journalIssueSchema),
}) satisfies z.ZodType<Omit<IPostedPayrollImport, 'issues'>>;

export const cancelledPayrollImportSchema = payrollImportSchema.extend({
  cancelledCount: countSchema,
}) satisfies z.ZodType<ICancelledPayrollImport>;

export const payrollErrorRowsSchema = z.strictObject({
  fileName: z.string(),
  rows: z.array(
    z.strictObject({
      lineNo: z.number().int().positive(),
      cells: z.record(
        z.enum(EPayrollImportColumn),
        z.union([z.string(), z.number(), z.boolean(), z.null()]),
      ),
      reasons: z.array(skipReasonSchema).min(1),
    }),
  ),
}) satisfies z.ZodType<IPayrollImportErrorRows>;

/** The body of `PAYROLL_IMPORT_FILE_INVALID`. */
export const payrollFileRefusalSchema = z.looseObject({
  code: z.string(),
  details: z.array(
    z.strictObject({
      code: z.enum(EPayrollFileIssueCode),
      params: paramsSchema.optional(),
    }) satisfies z.ZodType<IPayrollFileIssue>,
  ),
});

/** The names of the columns as the template prints them (Bảng 4.16a). */
const HEADERS = [
  'Mã nhân viên*',
  'Tháng lương*',
  'Lương*',
  'Phụ cấp',
  'BHXH nhân viên',
  'BHYT nhân viên',
  'BHTN nhân viên',
  'Thuế thu nhập cá nhân',
  'Thực lĩnh*',
  'Tài khoản chi phí*',
  'BHXH pháp nhân',
  'BHYT pháp nhân',
  'BHTN pháp nhân',
  'Kinh phí công đoàn',
  'Tạm ứng trừ lương',
  'Khoản trừ khác',
  'Phòng ban',
] as const;

export interface IPayrollRow {
  code: string;
  month: string;
  salary: number | string;
  /** An object for a formula. */
  allowance: number | CellObject;
  /** BHXH, BHYT, BHTN held back from the employee. */
  employeeInsurance: readonly [number, number, number];
  tax: number;
  netPay: number;
  account: string;
  /** BHXH, BHYT, BHTN, KPCĐ paid by the company. */
  company: readonly [number, number, number, number];
  advance: number;
  otherDeduction: number;
  department: string | null;
}

/** P5-S1: NV012 as the specification gives it, two more so that 3341 ends at 43,945,000. */
export const NV012: IPayrollRow = {
  code: 'NV012',
  month: '07/2025',
  salary: 20_000_000,
  allowance: 2_000_000,
  employeeInsurance: [1_600_000, 300_000, 200_000],
  tax: 120_000,
  netPay: 19_780_000,
  account: '6421',
  company: [3_500_000, 600_000, 200_000, 400_000],
  advance: 0,
  otherDeduction: 0,
  department: 'KT',
};

export const NV015: IPayrollRow = {
  ...NV012,
  code: 'NV015',
  salary: 15_000_000,
  allowance: 0,
  employeeInsurance: [1_200_000, 225_000, 150_000],
  tax: 0,
  netPay: 13_425_000,
  company: [2_625_000, 450_000, 150_000, 300_000],
};

export const NV020: IPayrollRow = {
  ...NV015,
  code: 'NV020',
  salary: 12_000_000,
  employeeInsurance: [960_000, 180_000, 120_000],
  netPay: 10_740_000,
  company: [2_100_000, 360_000, 120_000, 240_000],
};

/** The rows as an accountant would type them into the template. */
export const composePayrollFile = (rows: readonly IPayrollRow[]): Promise<Buffer> =>
  writeXlsxFile([
    {
      sheet: 'Lương nhập bù',
      data: [
        HEADERS.map((value) => ({ value })),
        ...rows.map((row) =>
          [
            row.code,
            row.month,
            row.salary,
            row.allowance,
            ...row.employeeInsurance,
            row.tax,
            row.netPay,
            row.account,
            ...row.company,
            row.advance,
            row.otherDeduction,
            row.department,
          ].map((value) => (typeof value === 'object' ? value : { value })),
        ),
      ],
    },
  ]).toBuffer();

/** Voucher types survive the reset: "Phiếu kế toán" is taken away only by the file that added it. */
export interface IPayrollCatalogues {
  documentType: VoucherType;
  isAdded: boolean;
}

export const PAYROLL_DOCUMENT_TYPE = 'PKT';

export const addPayrollCatalogues = async (app: ITestApp): Promise<IPayrollCatalogues> => {
  const where = { code: PAYROLL_DOCUMENT_TYPE };
  const found = await app.prisma.voucherType.findUnique({ where });
  const documentType =
    found ??
    (await app.prisma.voucherType.create({
      data: {
        ...where,
        name: 'Phiếu kế toán',
        retention: 'TEN_YEARS',
        defaultPrefix: 'PKT',
        attachmentRules: { create: { companyId: null, attachmentRequired: true } },
      },
    }));
  return { documentType, isAdded: found === null };
};

export const dropPayrollCatalogues = async (
  app: ITestApp,
  { documentType, isAdded }: IPayrollCatalogues,
): Promise<void> => {
  if (isAdded) {
    await app.prisma.voucherType.delete({ where: { id: documentType.id } });
  }
};

/** A company catching up on 2025, with whoever is on its payroll. */
export interface IPayrollBooks {
  company: IWorkingCompany;
  july: AccountingPeriod;
  august: AccountingPeriod;
  /** By code. */
  accounts: ReadonlyMap<string, Account>;
  departmentId: string;
  chiefAccountantId: string;
  /** Holds every FIN-13 cell. */
  accountant: IClerk;
}

const CHART_FILE = path.join(__dirname, '../../prisma/seed-data/nap-san-tai-khoan-tt99.csv');

/**
 * The chart FIN-02 loads for everyone, which the reset takes away. A chart made up here would hide
 * what the real one refuses: 334 takes no line, its child 3341 does.
 */
export const addStandardChart = async (app: ITestApp): Promise<void> => {
  const { accounts } = toSeedAccounts(parseCsv(readFileSync(CHART_FILE, 'utf8')));
  const ids = new Map(accounts.map(({ code }) => [code, randomUUID()]));
  await app.prisma.account.createMany({
    data: accounts.map(({ parentCode, ...account }) => ({
      ...account,
      id: ids.get(account.code),
      parentId: parentCode === null ? null : ids.get(parentCode),
      isStandard: true,
    })),
  });
};

export const addEmployees = async (
  app: ITestApp,
  { companyId, departmentId }: { companyId: string; departmentId: string },
  codes: readonly string[],
): Promise<void> => {
  await app.prisma.employee.createMany({
    data: codes.map((code) => ({
      companyId,
      departmentId,
      code,
      fullName: `Nhân viên ${code}`,
      jobTitle: 'Kế toán viên',
    })),
  });
};

/** Before each test, after the reset. */
export const openPayrollBooks = async (app: ITestApp): Promise<IPayrollBooks> => {
  const company = await createCompany(app, { firstPeriodStart: toDateColumn('2025-07-01') });
  const chief = await createUser(app, { defaultCompanyId: company.id });
  await grantRole(app, chief.id, company.id, CompanyRole.CHIEF_ACCOUNTANT);
  await app.prisma.company.update({
    where: { id: company.id },
    data: { chiefAccountantId: chief.id },
  });
  const year = await app.prisma.fiscalYear.create({
    data: {
      companyId: company.id,
      year: 2025,
      startDate: toDateColumn('2025-01-01'),
      endDate: toDateColumn('2025-12-31'),
    },
  });
  const periodOf = (number: number, startDate: string, endDate: string) =>
    app.prisma.accountingPeriod.create({
      data: {
        companyId: company.id,
        fiscalYearId: year.id,
        number,
        startDate: toDateColumn(startDate),
        endDate: toDateColumn(endDate),
      },
    });
  const july = await periodOf(7, '2025-07-01', '2025-07-31');
  const august = await periodOf(8, '2025-08-01', '2025-08-31');
  await addStandardChart(app);
  const accounts = await app.prisma.account.findMany();
  await app.prisma.expenseItem.create({
    data: {
      code: 'LUONG',
      name: 'Lương và các khoản trích theo lương',
      nameFold: 'luong va cac khoan trich theo luong',
      level: 1,
      nature: 'DIRECT_SERVICE',
      costElement: 'DIRECT_LABOR',
      status: 'ACTIVE',
      isSystem: true,
    },
  });
  const department = await app.prisma.department.create({
    data: { companyId: company.id, code: 'KT', name: 'Phòng Kế toán' },
  });
  await addEmployees(app, { companyId: company.id, departmentId: department.id }, [
    'NV012',
    'NV015',
    'NV020',
  ]);
  return {
    company,
    july,
    august,
    accounts: new Map(accounts.map((account) => [account.code, account])),
    departmentId: department.id,
    chiefAccountantId: chief.id,
    accountant: await registerClerk(app, company, CompanyRole.ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
    ]),
  };
};

/** Uploads are limited by address: each one comes from its own, as from people in many places. */
let uploadSerial = 0;
const nextAddress = (): string => {
  uploadSerial += 1;
  return `10.8.${Math.floor(uploadSerial / 250)}.${(uploadSerial % 250) + 1}`;
};

const envelopeSchema = z.looseObject({ data: z.unknown().optional(), code: z.string().optional() });

export interface IUploadOptions {
  month?: string;
  key?: string;
  fileName?: string;
  /** The boxes of the form, by account id. One left out is not sent, as by the form of before. */
  accounts?: Partial<Record<EPayrollImportAccount, string>>;
}

/** The routes of the payroll imports, as `clerk` calls them. */
export const payrollApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const headers = {
    Authorization: `Bearer ${clerk.token}`,
    [WORKING_COMPANY_HEADER]: clerk.companyId,
  };
  const download = (path: string): Promise<Response> =>
    fetch(`${app.baseUrl}/payroll-imports/${path}`, { headers });
  /** `bytes: null` sends the form without a file. */
  const upload = async (
    bytes: Buffer | null,
    {
      month = '2025-07',
      key = randomUUID(),
      fileName = 'luong-07-2025.xlsx',
      accounts = {},
    }: IUploadOptions = {},
  ): Promise<IReply> => {
    const form = new FormData();
    form.set(PAYROLL_IMPORT_MONTH_FIELD, month);
    Object.entries(accounts).forEach(([box, accountId]) => form.set(box, accountId));
    if (bytes !== null) {
      form.set(PAYROLL_IMPORT_FILE_FIELD, new Blob([new Uint8Array(bytes)]), fileName);
    }
    const response = await fetch(`${app.baseUrl}/payroll-imports`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': key, 'X-Forwarded-For': nextAddress() },
      body: form,
    });
    const body: unknown = await response.json();
    const { data, code } = envelopeSchema.parse(body);
    return { status: response.status, data, code, body };
  };
  return {
    upload,
    download,
    create: async (rows: readonly IPayrollRow[], options?: IUploadOptions): Promise<IReply> =>
      upload(await composePayrollFile(rows), options),
    list: (query = '') => app.api.get(`/payroll-imports${query}`, asClerk),
    read: (id: string) => app.api.get(`/payroll-imports/${id}`, asClerk),
    entries: (id: string, query = '') =>
      app.api.get(`/payroll-imports/${id}/entries${query}`, asClerk),
    post: (id: string, version: number) =>
      app.api.post(`/payroll-imports/${id}/post`, { ...asClerk, body: { version } }),
    remove: (id: string, version: number) =>
      app.api.delete(`/payroll-imports/${id}`, { ...asClerk, body: { version } }),
    cancel: (id: string, input: ICancelPayrollImportInput) =>
      app.api.post(`/payroll-imports/${id}/cancel`, { ...asClerk, body: input }),
    errorRows: (id: string) => app.api.post(`/payroll-imports/${id}/error-rows`, asClerk),
    dismissMark: (id: string, entryId: string) =>
      app.api.post(`/payroll-imports/${id}/entries/${entryId}/dismiss-mark`, asClerk),
  };
};
