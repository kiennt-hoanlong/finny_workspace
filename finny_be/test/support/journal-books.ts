import { randomUUID } from 'node:crypto';
import {
  ACCOUNTING_CURRENCY,
  EAuditModule,
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EPermissionAction,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IWorkingCompany,
} from '@finny/shared';
import {
  Account,
  AccountingPeriod,
  CompanyRole,
  FiscalYear,
  Partner,
  Prisma,
  ReportLine,
  StoredFile,
  StoredFilePurpose,
  VoucherType,
} from '@prisma/client';
import { toDateColumn } from '../../src/database/date-column';
import { allow, createCompany, createUser, grantRole, registerAt } from './actors';
import { IApi, IReply } from './api';
import { ITestApp } from './app';

/** Voucher types, currencies and B03 lines survive the reset: the rows of the journal files. */
export const OWN = 'ZJ';

const { Fin13 } = EAuditModule;
const { View, Create, Update, Delete, Post } = EPermissionAction;

/** Someone signed in at the company of the books. */
export interface IClerk {
  token: string;
  userId: string;
  companyId: string;
}

/** What the files of journal entries share across their tests. */
export interface IJournalCatalogues {
  /** B03 "Tiền chi trả cho người cung cấp", where payments to suppliers go (P1-S2). */
  supplierPayments: ReportLine;
  /** Another line of B03, for an indicator chosen by hand. */
  otherPayments: ReportLine;
  /** The bank of the fund source Vietcombank. */
  bankId: string;
  /** Whether the files added the accounting currency, and take it away at the end. */
  addedDong: boolean;
}

/** A company with its books for 2027, ready for the accountant's entries. */
export interface IJournalBooks {
  company: IWorkingCompany;
  year: FiscalYear;
  january: AccountingPeriod;
  february: AccountingPeriod;
  voucherType: VoucherType;
  /** 6427, 133, 331 (partners), 112 (fund sources, "Nhạy cảm"). */
  accounts: Record<'expense' | 'vat' | 'payable' | 'bank', Account>;
  /** Sông Hồng (DT00150) and Minh An, suppliers. */
  partners: Record<'songHong' | 'minhAn', Partner>;
  /** Vietcombank, the fund source of 112. */
  vietcombankId: string;
  chiefAccountantId: string;
  /** Holds every FIN-13 cell this file uses. */
  accountant: IClerk;
}

const ensureReportLine = (app: ITestApp, code: string, name: string, sortOrder: number) =>
  app.prisma.reportLine.upsert({
    where: { template_code: { template: 'B03', code } },
    update: {},
    create: { template: 'B03', code, name, sortOrder },
  });

/** Once per file, before every test: what the reset of the database keeps. */
export const addJournalCatalogues = async (app: ITestApp): Promise<IJournalCatalogues> => {
  // The currency every amount in dong is kept under: no migration adds it. Not as the base one,
  // which other files add under their own code (one base currency at most).
  const dong = await app.prisma.currency.findUnique({ where: { code: ACCOUNTING_CURRENCY } });
  if (dong === null) {
    await app.prisma.currency.create({
      data: { code: ACCOUNTING_CURRENCY, name: 'Đồng Việt Nam', decimals: 0 },
    });
  }
  const bank = await app.prisma.bank.upsert({
    where: { code: `${OWN}VCB` },
    update: {},
    create: { code: `${OWN}VCB`, name: 'Ngân hàng TMCP Ngoại thương Việt Nam', shortName: 'VCB' },
  });
  return {
    bankId: bank.id,
    supplierPayments: await ensureReportLine(
      app,
      `${OWN}02`,
      'Tiền chi trả cho người cung cấp',
      9002,
    ),
    otherPayments: await ensureReportLine(app, `${OWN}07`, 'Tiền chi khác', 9007),
    addedDong: dong === null,
  };
};

/** Once per file, after every test and the last reset. */
export const dropJournalCatalogues = async (
  app: ITestApp,
  catalogues: IJournalCatalogues,
): Promise<void> => {
  await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
  await app.prisma.reportLine.deleteMany({
    where: { id: { in: [catalogues.supplierPayments.id, catalogues.otherPayments.id] } },
  });
  await app.prisma.bank.deleteMany({ where: { id: catalogues.bankId } });
  if (catalogues.addedDong) {
    await app.prisma.currency.delete({ where: { code: ACCOUNTING_CURRENCY } });
  }
};

/** A shared account, an asset with nothing asked of its lines but what `flags` say. */
export const addAccount = (
  app: ITestApp,
  code: string,
  flags: Partial<Prisma.AccountCreateInput>,
): Promise<Account> =>
  app.prisma.account.create({
    data: {
      code,
      name: `Tài khoản ${code}`,
      level: 1,
      type: 'ASSET',
      balanceNature: 'DEBIT',
      ...flags,
    },
  });

/**
 * A role of the company with the FIN-13 cells given (the matrix is shared by every company), and
 * someone signed in with it.
 */
export const registerClerk = async (
  app: ITestApp,
  company: IWorkingCompany,
  role: CompanyRole,
  actions: readonly EPermissionAction[],
): Promise<IClerk> => {
  await allow(
    app,
    role,
    actions.map((action): [EAuditModule, EPermissionAction] => [Fin13, action]),
  );
  const actor = await registerAt(app, company, [role]);
  return { token: actor.accessToken, userId: actor.user.id, companyId: company.id };
};

export const addSupplier = (
  app: ITestApp,
  { userId }: IClerk,
  code: string,
  name: string,
): Promise<Partner> =>
  app.prisma.partner.create({
    data: { code, name, isSupplier: true, createdById: userId, updatedById: userId },
  });

/**
 * Before each test, after the reset: the company with its fiscal year 2027 (January and February),
 * its chief accountant (QT-65), the voucher type "Phiếu kế toán" that asks for the original
 * (PKT-2027-00001 first), the accounts, partners and fund source of P1-S1 and P1-S2, and the row
 * of FIN-02 that sends a payment to a supplier to B03.
 */
export const openJournalBooks = async (
  app: ITestApp,
  catalogues: IJournalCatalogues,
): Promise<IJournalBooks> => {
  await app.prisma.voucherType.deleteMany({ where: { code: { startsWith: OWN } } });
  const company = await createCompany(app);
  const chief = await createUser(app, { defaultCompanyId: company.id });
  await grantRole(app, chief.id, company.id, CompanyRole.CHIEF_ACCOUNTANT);
  await app.prisma.company.update({
    where: { id: company.id },
    data: { chiefAccountantId: chief.id },
  });
  const year = await app.prisma.fiscalYear.create({
    data: {
      companyId: company.id,
      year: 2027,
      startDate: toDateColumn('2027-01-01'),
      endDate: toDateColumn('2027-12-31'),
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
  const january = await periodOf(1, '2027-01-01', '2027-01-31');
  const february = await periodOf(2, '2027-02-01', '2027-02-28');
  const voucherType = await app.prisma.voucherType.create({
    data: {
      code: `${OWN}-PKT`,
      name: 'Phiếu kế toán',
      retention: 'TEN_YEARS',
      defaultPrefix: 'PKT',
      attachmentRules: { create: { companyId: null, attachmentRequired: true } },
    },
  });
  const accounts = {
    expense: await addAccount(app, '6427', { type: 'EXPENSE' }),
    vat: await addAccount(app, '133', {}),
    payable: await addAccount(app, '331', {
      type: 'LIABILITY',
      balanceNature: 'BOTH',
      tracksPartner: true,
      dueDateSource: 'PAYMENT_TERM_PAYABLE',
    }),
    bank: await addAccount(app, '112', {
      requiresCashSource: true,
      manualControlLevel: 'SENSITIVE',
    }),
  };
  const accountant = await registerClerk(app, company, CompanyRole.ACCOUNTANT, [
    View,
    Create,
    Update,
    Delete,
    Post,
  ]);
  const minhAnCode = `${OWN}${randomUUID().slice(0, 6)}`;
  const partners = {
    songHong: await addSupplier(app, accountant, 'DT00150', 'Công ty Sông Hồng'),
    minhAn: await addSupplier(app, accountant, minhAnCode, 'Công ty Minh An'),
  };
  const vietcombank = await app.prisma.cashSource.create({
    data: {
      companyId: company.id,
      code: 'VCB',
      name: 'Vietcombank',
      kind: 'BANK',
      bankId: catalogues.bankId,
      accountNumber: '0011001234567',
      currencyCode: ACCOUNTING_CURRENCY,
      accountId: accounts.bank.id,
      custodianUserId: chief.id,
      status: 'ACTIVE',
    },
  });
  await app.prisma.cashFlowMapping.create({
    data: {
      direction: 'OUTFLOW',
      contraAccountId: accounts.payable.id,
      reportLineId: catalogues.supplierPayments.id,
    },
  });
  return {
    company,
    year,
    january,
    february,
    voucherType,
    accounts,
    partners,
    vietcombankId: vietcombank.id,
    chiefAccountantId: chief.id,
    accountant,
  };
};

/** A line in dong with nothing but its account and amount. */
export const lineOf = (
  account: Account,
  side: { debit?: number; credit?: number },
  over: Partial<IJournalEntryLineInput> = {},
): IJournalEntryLineInput => ({
  pairNo: null,
  accountId: account.id,
  debit: side.debit ?? 0,
  credit: side.credit ?? 0,
  partnerId: null,
  employeeId: null,
  departmentId: null,
  expenseItemId: null,
  projectId: null,
  projectItemId: null,
  fundSourceId: null,
  dueDate: null,
  foreignAmount: null,
  rateType: null,
  description: null,
  ...over,
});

/** P1-S1: Nợ 6427 30.000.000, Nợ 133 3.000.000 / Có 331 Sông Hồng 33.000.000. */
export const consultingLines = (books: IJournalBooks): IJournalEntryLineInput[] => [
  lineOf(books.accounts.expense, { debit: 30_000_000 }),
  lineOf(books.accounts.vat, { debit: 3_000_000 }),
  lineOf(books.accounts.payable, { credit: 33_000_000 }, { partnerId: books.partners.songHong.id }),
];

/** P1-S2: Nợ 331 Minh An / Có 112 Vietcombank 20.000.000. */
export const paymentLines = (books: IJournalBooks): IJournalEntryLineInput[] => [
  lineOf(books.accounts.payable, { debit: 20_000_000 }, { partnerId: books.partners.minhAn.id }),
  lineOf(books.accounts.bank, { credit: 20_000_000 }, { fundSourceId: books.vietcombankId }),
];

/** A whole entry of the voucher type of the books, in dong, numbered by the system. */
export const entryOf = (
  books: Pick<IJournalBooks, 'voucherType'>,
  lines: IJournalEntryLineInput[],
  over: Partial<IJournalEntryInput> = {},
): IJournalEntryInput => ({
  postingDate: '2027-01-12',
  documentDate: '2027-01-12',
  documentTypeId: books.voucherType.id,
  documentNumberSource: EDocumentNumberSource.System,
  documentNumber: null,
  expectedDocumentNumber: null,
  description: 'Chi phí tư vấn tháng 1',
  currencyCode: ACCOUNTING_CURRENCY,
  templateId: null,
  inputMode: EJournalEntryInputMode.Line,
  lines,
  attachments: [],
  cashFlowOverrides: [],
  ...over,
});

/** The routes of journal entries, as `clerk` calls them. */
export const journalApi = (api: IApi, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  return {
    create: (body: object, idempotencyKey: string = randomUUID()): Promise<IReply> =>
      api.post('/journal-entries', {
        ...asClerk,
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
    update: (id: string, body: object): Promise<IReply> =>
      api.put(`/journal-entries/${id}`, { ...asClerk, body }),
    remove: (id: string, version: number): Promise<IReply> =>
      api.delete(`/journal-entries/${id}`, { ...asClerk, body: { version } }),
    post: (id: string, version: number): Promise<IReply> =>
      api.post(`/journal-entries/${id}/post`, { ...asClerk, body: { version } }),
    validate: (body: object): Promise<IReply> =>
      api.post('/journal-entries/validate', { ...asClerk, body }),
    nextNumber: (documentTypeId: string, documentDate: string): Promise<IReply> =>
      api.get(
        `/journal-entries/next-document-number?documentTypeId=${documentTypeId}&documentDate=${documentDate}`,
        asClerk,
      ),
    read: (id: string): Promise<IReply> => api.get(`/journal-entries/${id}`, asClerk),
  };
};

/** A voucher file `uploadedById` put in the store of the company, or a file for another purpose. */
export const storeEvidence = (
  app: ITestApp,
  companyId: string,
  uploadedById: string,
  purpose: StoredFilePurpose = StoredFilePurpose.JOURNAL_EVIDENCE,
): Promise<StoredFile> =>
  app.prisma.storedFile.create({
    data: {
      storageKey: `${OWN}/${randomUUID()}`,
      fileName: 'hoa-don.pdf',
      contentType: 'application/pdf',
      sizeBytes: 1024,
      uploadedById,
      companyId,
      purpose,
    },
  });
