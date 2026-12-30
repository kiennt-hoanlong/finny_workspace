import {
  EAuditAction,
  EAuditObjectType,
  EPayrollImportAccount,
  IJournalEntry,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IUpdateJournalEntryInput,
} from '@finny/shared';
import { Account, AuditLog } from '@prisma/client';
import { z } from 'zod';
import { BalanceComparisonService } from '../../src/modules/journal/balance-comparison.service';
import { IReply } from './api';
import { ITestApp } from './app';
import { journalApi, storeEvidence } from './journal-books';
import { correctionsApi, reversedSchema, sentLineOf } from './journal-corrections';
import { journalEntryDetailSchema } from './journal-schemas';
import {
  IPayrollBooks,
  IPayrollRow,
  NV012,
  NV015,
  NV020,
  payrollApi,
  payrollImportDetailSchema,
  payrollImportEntrySchema,
  payrollImportSchema,
  postedPayrollImportSchema,
} from './payroll-imports';

type TEntryDetail = z.infer<typeof journalEntryDetailSchema>;

export const JULY: readonly IPayrollRow[] = [NV012, NV015, NV020];

const expectStatus = (reply: IReply, status: number, what: string): void => {
  if (reply.status !== status) {
    throw new Error(`${what} answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
};

/** What the accountant of the books does with payroll files, and what the books then say. */
export const payrollBench = (app: ITestApp, books: IPayrollBooks) => {
  const api = payrollApi(app, books.accountant);
  const journal = journalApi(app.api, books.accountant);
  const corrections = correctionsApi(app.api, books.accountant);

  const accountOf = (code: string): Account => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account;
  };

  const readImport = async (id: string): Promise<IPayrollImportDetail> =>
    payrollImportDetailSchema.parse((await api.read(id)).data);

  /** By employee code: the first one is that of NV012. */
  const entriesOf = async (id: string): Promise<IPayrollImportEntry[]> =>
    payrollImportEntrySchema.array().parse((await api.entries(id)).data);

  const entryDetail = async (id: string): Promise<TEntryDetail> =>
    journalEntryDetailSchema.parse((await journal.read(id)).data);

  return {
    api,
    journal,
    corrections,
    accountOf,
    readImport,
    entriesOf,
    entryDetail,

    importRows: async (
      rows: readonly IPayrollRow[] = JULY,
      month = '2025-07',
      accounts: Partial<Record<EPayrollImportAccount, string>> = {},
    ): Promise<IPayrollImport> => {
      const reply = await api.create(rows, { month, accounts });
      expectStatus(reply, 201, 'the import');
      return payrollImportSchema.parse(reply.data);
    },

    postImport: async ({ id, version }: Pick<IPayrollImport, 'id' | 'version'>) => {
      const reply = await api.post(id, version);
      expectStatus(reply, 200, 'the posting');
      return postedPayrollImportSchema.parse(reply.data);
    },

    firstEntryId: async (importId: string): Promise<string> => {
      const [first] = await entriesOf(importId);
      if (first === undefined) throw new Error('the import has no entry');
      return first.id;
    },

    /** What the books say an account has moved by, credit less debit. */
    creditOf: async (code: string): Promise<number> => {
      const { _sum } = await app.prisma.accountBalance.aggregate({
        where: { companyId: books.company.id, account: { code } },
        _sum: { debit: true, credit: true },
      });
      return (_sum.credit?.toNumber() ?? 0) - (_sum.debit?.toNumber() ?? 0);
    },

    /** Every balance the ledger does not confirm. */
    compareBalances: () =>
      app.prisma.$transaction((tx) =>
        app
          .get(BalanceComparisonService)
          .compare(tx, { companyId: books.company.id, day: '2025-08-31' }),
      ),

    auditsOf: (objectType: EAuditObjectType, action: EAuditAction): Promise<AuditLog[]> =>
      app.prisma.auditLog.findMany({ where: { objectType, action }, orderBy: { seq: 'asc' } }),

    lockJuly: () =>
      app.prisma.accountingPeriod.update({
        where: { id: books.july.id },
        data: { status: 'LOCKED' },
      }),

    lockAccount: (code: string) =>
      app.prisma.account.update({
        where: { id: accountOf(code).id },
        data: { status: 'INACTIVE' },
      }),

    /** The form of a draft as its page opens it. */
    formOf: (detail: TEntryDetail): IUpdateJournalEntryInput => ({
      version: detail.version,
      postingDate: detail.postingDate,
      documentDate: detail.documentDate,
      documentTypeId: detail.documentType?.id ?? null,
      documentNumberSource: detail.documentNumberSource,
      documentNumber: detail.documentNumber,
      expectedDocumentNumber: null,
      description: detail.description,
      currencyCode: detail.currencyCode,
      templateId: null,
      inputMode: detail.inputMode,
      lines: detail.lines.map(sentLineOf),
      attachments: [],
      cashFlowOverrides: [],
    }),

    cancelEntry: async (id: string, reason = 'Đảo nhầm bút toán'): Promise<IReply> =>
      corrections.cancel(id, { version: (await entryDetail(id)).version, reason }),

    /** The entry turned around on its own, in August. Two of them need two numbers. */
    reverseEntry: async (entryId: string, documentNumber = 'PKT-D01'): Promise<IJournalEntry> => {
      const basis = await storeEvidence(app, books.company.id, books.accountant.userId);
      const reply = await corrections.reverse(entryId, {
        version: (await entryDetail(entryId)).version,
        postingDate: '2025-08-31',
        reversalBasis: 'Biên bản số 12',
        basisFileIds: [basis.id],
        documentNumber,
      });
      expectStatus(reply, 201, 'the reversal');
      return reversedSchema.parse(reply.data).entry;
    },
  };
};
