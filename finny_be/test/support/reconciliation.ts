import {
  EAuditSource,
  EDiscrepancyField,
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EEntrySide,
  ELedgerCheckType,
  ELedgerIntegrityRunKind,
  ELedgerPartyKind,
  EReconciliationRunKind,
  EReconciliationRunStatus,
  IBalanceDiscrepancy,
  ILedgerIntegrity,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunDetail,
  IResolvedDiscrepancies,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../../src/common/decorators/audit-context.decorator';
import { LedgerNightlyCheckService } from '../../src/modules/journal/ledger-nightly-check.service';
import { LedgerWriteService } from '../../src/modules/journal/ledger-write.service';
import { composeStoredMail } from '../../src/modules/notifications/notification-templates';
import { createUser, grantRole } from './actors';
import { IReply } from './api';
import { ITestApp } from './app';
import { consultingLines, entryOf, IClerk, IJournalBooks, journalApi } from './journal-books';
import { savedJournalEntrySchema } from './journal-schemas';
import { codedRefSchema, pageMetaSchema } from './schemas';

/**
 * The answers of "Đối soát số dư" (G7), checked against the contract of @finny/shared with strict
 * objects, as `cash-flow-schemas.ts` does for G6.
 */
const momentSchema = z.iso.datetime();
const userRefSchema = z.strictObject({ id: z.uuid(), name: z.string() });
const periodSchema = z.strictObject({
  id: z.uuid(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
});
const sidedAmountSchema = z.strictObject({
  side: z.enum(EEntrySide),
  amount: z.number().int().nonnegative(),
});

const runRefSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(EReconciliationRunKind),
  startedAt: momentSchema,
  triggeredBy: userRefSchema.nullable(),
});

export const runSchema = runRefSchema.extend({
  status: z.enum(EReconciliationRunStatus),
  finishedAt: momentSchema.nullable(),
  discrepancyCount: z.number().int().nonnegative().nullable(),
  openDiscrepancyCount: z.number().int().nonnegative(),
  note: z.string().nullable(),
}) satisfies z.ZodType<IReconciliationRun>;

const subjectSchema = z.strictObject({
  period: periodSchema,
  account: codedRefSchema,
  party: codedRefSchema.extend({ kind: z.enum(ELedgerPartyKind) }).nullable(),
  payrollMasked: z.boolean(),
  mismatchedFields: z.array(z.enum(EDiscrepancyField)),
  storedDebit: z.number().int(),
  recomputedDebit: z.number().int(),
  storedCredit: z.number().int(),
  recomputedCredit: z.number().int(),
  storedClosing: sidedAmountSchema,
  recomputedClosing: sidedAmountSchema,
  differences: z.strictObject({
    debit: z.number().int(),
    credit: z.number().int(),
    closing: z.number().int(),
  }),
  difference: z.number().int(),
  attachments: z.array(
    z.strictObject({ id: z.uuid(), fileName: z.string(), byteSize: z.number().int() }),
  ),
});

const lineSchema = subjectSchema.extend({
  id: z.uuid(),
  status: z.enum(EDiscrepancyStatus),
  resolution: z.enum(EDiscrepancyResolution).nullable(),
  note: z.string().nullable(),
  resolvedBy: userRefSchema.nullable(),
  resolvedAt: momentSchema.nullable(),
  closedByRun: runRefSchema.extend({ note: z.string().nullable() }).nullable(),
}) satisfies z.ZodType<IBalanceDiscrepancy>;

export const runDetailSchema = runSchema.extend({
  closedDiscrepancyCount: z.number().int().nonnegative(),
  openPeriods: z.array(periodSchema),
  discrepancies: z.strictObject({ items: z.array(lineSchema), meta: pageMetaSchema }),
}) satisfies z.ZodType<IReconciliationRunDetail>;

export const runPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(runSchema),
  meta: pageMetaSchema,
});

export const openPageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(
    subjectSchema.extend({
      discrepancyId: z.uuid(),
      firstRun: runRefSchema,
      lastRun: runRefSchema,
    }) satisfies z.ZodType<IOpenDiscrepancyGroup>,
  ),
  meta: pageMetaSchema,
});

export const resolvedSchema = z.strictObject({
  closedCount: z.number().int().positive(),
}) satisfies z.ZodType<IResolvedDiscrepancies>;

export const integritySchema = z.strictObject({
  lastRun: z
    .strictObject({ kind: z.enum(ELedgerIntegrityRunKind), finishedAt: momentSchema })
    .nullable(),
  openIncidents: z.array(
    z.strictObject({
      id: z.uuid(),
      checkType: z.enum(ELedgerCheckType),
      period: periodSchema,
      openedAt: momentSchema,
    }),
  ),
}) satisfies z.ZodType<ILedgerIntegrity>;

/** 23:05 in Viet Nam on a day of January 2027, the month the tests post in. */
export const nightOf = (day: number): Date =>
  new Date(`2027-01-${String(day).padStart(2, '0')}T16:05:00.000Z`);

/** What the 23:00 job does, at a moment of the test's choosing. */
export const runNight = (app: ITestApp, at: Date): Promise<void> =>
  app.get(LedgerNightlyCheckService).run(() => at);

/** The routes of G7 and the notice of the books, as `clerk` calls them. */
export const reconciliationApi = (app: ITestApp, clerk: IClerk) => {
  const asClerk = { token: clerk.token, companyId: clerk.companyId };
  const { api } = app;
  return {
    listRuns: (query = ''): Promise<IReply> =>
      api.get(`/balance-reconciliation/runs${query}`, asClerk),
    readRun: (id: string, query = ''): Promise<IReply> =>
      api.get(`/balance-reconciliation/runs/${id}${query}`, asClerk),
    listOpen: (query = ''): Promise<IReply> =>
      api.get(`/balance-reconciliation/open-discrepancies${query}`, asClerk),
    resolve: (id: string, body: object): Promise<IReply> =>
      api.post(`/balance-reconciliation/discrepancies/${id}/resolve`, { ...asClerk, body }),
    recalculate: (body: object): Promise<IReply> =>
      api.post('/balance-reconciliation/recalculate', { ...asClerk, body }),
    readIntegrity: (): Promise<IReply> => api.get('/ledger/integrity', asClerk),
    readOverview: (): Promise<IReply> => api.get('/accounting/overview', asClerk),
    /** The bytes themselves, which are not an envelope. */
    openFile: (discrepancyId: string, attachmentId: string): Promise<Response> =>
      fetch(
        `${app.baseUrl}/balance-reconciliation/discrepancies/${discrepancyId}/attachments/${attachmentId}`,
        { headers: { Authorization: `Bearer ${clerk.token}` } },
      ),
  };
};

/** P1-S1 posted by the accountant of the books: Có 331 Sông Hồng 33.000.000. */
export const postConsulting = async (
  app: ITestApp,
  books: IJournalBooks,
  postingDate = '2027-01-12',
): Promise<string> => {
  const journal = journalApi(app.api, books.accountant);
  const saved = await journal.create(
    entryOf(books, consultingLines(books), { postingDate, documentDate: postingDate }),
  );
  const { id, version } = savedJournalEntrySchema.parse(saved.data).entry;
  const posted = await journal.post(id, version);
  if (posted.status >= 300) {
    throw new Error(`posting answered ${posted.status}: ${JSON.stringify(posted.body)}`);
  }
  return id;
};

/** The credit kept for 331 in January, changed in the database as nobody can in Finny. */
export const skewPayable = async (
  app: ITestApp,
  books: IJournalBooks,
  amount: number,
): Promise<void> => {
  await app.prisma.accountBalance.updateMany({
    where: {
      companyId: books.company.id,
      periodId: books.january.id,
      accountId: books.accounts.payable.id,
    },
    data: { credit: { increment: amount } },
  });
};

/** A promise somebody else settles. */
export const createGate = () => {
  let open = (): void => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { open: () => open(), opened };
};

/**
 * Someone writing the books of the company, who does `work` and saves only once told to let go:
 * what the answer does.
 */
export const holdBooks = async (
  app: ITestApp,
  companyId: string,
  work = (): Promise<unknown> => Promise.resolve(),
): Promise<() => Promise<void>> => {
  const held = createGate();
  const release = createGate();
  const holding = app
    .get(LedgerWriteService)
    .run(companyId, { audit: composeSystemAuditContext(EAuditSource.Schedule) }, async () => {
      held.open();
      await release.opened;
      await work();
      return { result: undefined, auditEntries: [] };
    });
  await held.opened;
  return async () => {
    release.open();
    await holding;
  };
};

export const waitUntil = async (isDone: () => Promise<boolean>): Promise<void> => {
  for (let round = 0; round < 100; round += 1) {
    if (await isDone()) {
      return;
    }
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
  }
  throw new Error('It did not happen in 5 seconds');
};

/** A person who holds the role at the company and does not sign in: they only get notices. */
export const addHolder = async (
  app: ITestApp,
  company: IWorkingCompany,
  role: CompanyRole,
): Promise<string> => {
  const user = await createUser(app, { defaultCompanyId: company.id });
  await grantRole(app, user.id, company.id, role);
  return user.id;
};

/** The texts of the notices recorded for a person, oldest first. */
export const readNotices = async (app: ITestApp, userId: string): Promise<string[]> => {
  const rows = await app.prisma.notificationOutbox.findMany({
    where: { recipientUserIds: { has: userId } },
    orderBy: { createdAt: 'asc' },
    select: { kind: true, payload: true },
  });
  return rows.map(({ kind, payload }) => composeStoredMail(kind, payload)?.text ?? '');
};
