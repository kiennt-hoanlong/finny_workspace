import {
  EAuditAction,
  EAuditObjectType,
  EAuditSource,
  EDocumentNumberSource,
  EJournalBlockerCode,
  EJournalEntryStatus,
  EJournalIssueCode,
  IJournalEntryInput,
} from '@finny/shared';
import { Account, Prisma } from '@prisma/client';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { toDateColumn } from '../src/database/date-column';
import { BalanceComparisonService } from '../src/modules/journal/balance-comparison.service';
import {
  IBatchCancelAsk,
  JournalBatchCancelService,
} from '../src/modules/journal/journal-batch-cancel.service';
import { JournalBatchPostingService } from '../src/modules/journal/journal-batch-posting.service';
import { IPostingBatch } from '../src/modules/journal/journal-batch.rules';
import {
  ILedgerWriteOutcome,
  LEDGER_BATCH_TIMEOUT_MS,
  LedgerWriteService,
} from '../src/modules/journal/ledger-write.service';
import { payrollImportErrors } from '../src/modules/journal/payroll-import.errors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { entryOf, journalApi, lineOf } from './support/journal-books';
import { correctionsApi } from './support/journal-corrections';
import { savedJournalEntrySchema } from './support/journal-schemas';
import {
  addPayrollCatalogues,
  dropPayrollCatalogues,
  IPayrollBooks,
  IPayrollCatalogues,
  NV012,
  NV015,
  NV020,
  openPayrollBooks,
  payrollApi,
  payrollImportEntrySchema,
  payrollImportSchema,
} from './support/payroll-imports';
import { addProjectCost } from './support/project-costs';
import { nightOf, runNight } from './support/reconciliation';

const audit = composeSystemAuditContext(EAuditSource.Schedule);
const TRACE = { entryImportId: 'the import' };

/**
 * FIN-13 UC 4.16, 4.17, data-design 5.8: the entries of an import posted and cancelled together,
 * asked of the services themselves, as the two imports ask them.
 */
describe('Journal batches (e2e)', () => {
  let app: ITestApp;
  let catalogues: IPayrollCatalogues;
  let books: IPayrollBooks;
  let journal: ReturnType<typeof journalApi>;

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addPayrollCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openPayrollBooks(app);
    journal = journalApi(app.api, books.accountant);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropPayrollCatalogues(app, catalogues);
    await app.close();
  });

  const accountOf = (code: string): Account => {
    const account = books.accounts.get(code);
    if (account === undefined) throw new Error(`no account ${code}`);
    return account;
  };

  /** Nợ 3383 / Có 3384: neither asks anything of its lines. */
  const insuranceLines = (amount = 1_000_000) => [
    lineOf(accountOf('3383'), { debit: amount }),
    lineOf(accountOf('3384'), { credit: amount }),
  ];

  /** Nợ 3383 / Có 3341 for nobody, which no posting lets through. */
  const nobodysLines = () => [
    lineOf(accountOf('3383'), { debit: 500_000 }),
    lineOf(accountOf('3341'), { credit: 500_000 }),
  ];

  const save = async (
    day: string,
    { post = false, ...over }: Partial<IJournalEntryInput> & { post?: boolean } = {},
  ): Promise<string> => {
    const reply = await journal.create({
      ...entryOf({ voucherType: catalogues.documentType }, insuranceLines(), {
        postingDate: day,
        documentDate: day,
        documentNumberSource: EDocumentNumberSource.Manual,
        description: 'Điều chỉnh bảo hiểm tháng 7',
        ...over,
      }),
      post,
    });
    if (reply.status !== 201) {
      throw new Error(
        `the entry of ${day} answered ${reply.status}: ${JSON.stringify(reply.body)}`,
      );
    }
    return savedJournalEntrySchema.parse(reply.data).entry.id;
  };

  const openJanuary = async (year: number) => {
    const { id } = await app.prisma.fiscalYear.create({
      data: {
        companyId: books.company.id,
        year,
        startDate: toDateColumn(`${year}-01-01`),
        endDate: toDateColumn(`${year}-12-31`),
      },
    });
    await app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId: id,
        number: 1,
        startDate: toDateColumn(`${year}-01-01`),
        endDate: toDateColumn(`${year}-01-31`),
      },
    });
  };

  const run = <TResult>(
    work: (tx: Prisma.TransactionClient) => Promise<ILedgerWriteOutcome<TResult>>,
  ): Promise<TResult> =>
    app
      .get(LedgerWriteService)
      .run(books.company.id, { audit, timeoutMs: LEDGER_BATCH_TIMEOUT_MS }, work);

  const actorOf = () => ({
    companyId: books.company.id,
    actorId: books.accountant.userId,
    at: new Date(),
  });

  const postBatch = (
    ids: readonly string[],
    options: Omit<IPostingBatch, 'drafts'> = { givesDocumentNumbers: true },
  ) =>
    run(async (tx) => {
      const service = app.get(JournalBatchPostingService);
      const drafts = await service.lockDrafts(tx, books.company.id, ids);
      const { auditEntries, ...result } = await service.post(tx, actorOf(), { drafts, ...options });
      return { result, auditEntries };
    });

  const cancelBatch = (
    ids: readonly string[],
    refuse: IBatchCancelAsk['refuse'] = payrollImportErrors.cancelBlocked,
  ) =>
    run(async (tx) => {
      const actor = { ...actorOf(), reason: 'Nhầm tháng' };
      const ask = { entryIds: ids, trace: TRACE, refuse };
      const { auditEntries, ...result } = await app
        .get(JournalBatchCancelService)
        .cancel(tx, actor, ask);
      return { result, auditEntries };
    });

  const numbersOf = async (ids: readonly string[]) => {
    const rows = await app.prisma.journalEntry.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, status: true, entryNumber: true, documentNumber: true },
    });
    const byId = new Map(
      rows.map((row) => [row.id, [row.status, row.entryNumber, row.documentNumber] as const]),
    );
    return ids.map((id) => byId.get(id) ?? null);
  };

  /** Every balance the lines do not confirm. */
  const compareBalances = (day = '2026-01-31') =>
    app.prisma.$transaction((tx) =>
      app.get(BalanceComparisonService).compare(tx, { companyId: books.company.id, day }),
    );

  const statCounts = async () =>
    (await app.prisma.postingSuggestionStat.findMany({ select: { useCount: true } })).map(
      ({ useCount }) => useCount,
    );

  const auditsOf = (action: EAuditAction) =>
    app.prisma.auditLog.findMany({
      where: { objectType: EAuditObjectType.JournalEntry, action },
      orderBy: { seq: 'asc' },
    });

  const lockPeriods = (ids: readonly string[]) =>
    app.prisma.accountingPeriod.updateMany({
      where: { id: { in: [...ids] } },
      data: { status: 'LOCKED' },
    });

  describe('posting', () => {
    it('posts the drafts that pass, their numbers following each other in each year', async () => {
      await openJanuary(2026);
      const august = await save('2025-08-31');
      const refused = await save('2025-07-31', { lines: nobodysLines() });
      const january = await save('2026-01-31');
      const july = await save('2025-07-31');

      const result = await postBatch([august, refused, january, july]);

      const given = { isDocumentNumberGiven: true };
      expect(result.posted).toEqual([
        { id: august, entryNumber: 'BT-2025-00001', documentNumber: 'PKT-2025-00001', ...given },
        { id: january, entryNumber: 'BT-2026-00001', documentNumber: 'PKT-2026-00001', ...given },
        { id: july, entryNumber: 'BT-2025-00002', documentNumber: 'PKT-2025-00002', ...given },
      ]);
      expect(result.refused).toEqual([
        {
          id: refused,
          issues: [
            expect.objectContaining({ code: EJournalIssueCode.LineDimensionRequired, lineNo: 2 }),
          ],
        },
      ]);
      const { Draft, Posted } = EJournalEntryStatus;
      expect(await numbersOf([august, refused, january, july])).toEqual([
        [Posted, 'BT-2025-00001', 'PKT-2025-00001'],
        [Draft, null, null],
        [Posted, 'BT-2026-00001', 'PKT-2026-00001'],
        [Posted, 'BT-2025-00002', 'PKT-2025-00002'],
      ]);
      expect((await auditsOf(EAuditAction.Post)).map(({ objectId }) => objectId)).toEqual([
        august,
        january,
        july,
      ]);
      // The three entries use one pair of accounts under one description.
      expect(await statCounts()).toEqual([3]);
      expect(await compareBalances()).toEqual([]);
      // The checksums are the ones the nightly check finds again.
      await runNight(app, nightOf(25));
      expect(await app.prisma.ledgerIntegrityFinding.count()).toBe(0);

      // Once it is made good, the draft left goes on from the last numbers.
      await app.prisma.journalEntryLine.updateMany({
        where: { journalEntryId: refused, accountId: accountOf('3341').id },
        data: { accountId: accountOf('3386').id },
      });
      expect((await postBatch([refused])).posted).toEqual([
        { id: refused, entryNumber: 'BT-2025-00003', documentNumber: 'PKT-2025-00003', ...given },
      ]);
    });

    it('keeps what the sub-item of a project says of its cost, as the checksum does', async () => {
      const { item, project, subItem } = await addProjectCost(
        app,
        { companyId: books.company.id, userId: books.accountant.userId },
        { isDeductible: false },
      );
      const ofProject = { expenseItemId: item.id, projectId: project.id };
      const id = await save('2025-07-31', {
        lines: [
          lineOf(
            accountOf('3383'),
            { debit: 600_000 },
            { ...ofProject, projectItemId: subItem.id },
          ),
          lineOf(accountOf('3383'), { debit: 400_000 }, ofProject),
          lineOf(accountOf('3384'), { credit: 1_000_000 }),
        ],
      });

      expect((await postBatch([id])).posted).toHaveLength(1);

      const lines = await app.prisma.journalEntryLine.findMany({
        where: { journalEntryId: id },
        orderBy: { lineNo: 'asc' },
        select: { deductibleAtPosting: true },
      });
      expect(lines.map(({ deductibleAtPosting }) => deductibleAtPosting)).toEqual([
        false,
        null,
        null,
      ]);
      await runNight(app, nightOf(25));
      expect(await app.prisma.ledgerIntegrityFinding.count()).toBe(0);
    });

    it('passes over the numbers typed on the drafts, in the batch or out of it', async () => {
      const typed = await save('2025-07-31', { documentNumber: 'PKT-2025-00002' });
      const first = await save('2025-07-31');
      const second = await save('2025-08-31');

      const { posted } = await postBatch([first, typed, second], {
        givesDocumentNumbers: true,
        typedElsewhere: ['PKT-2025-00003'],
      });

      expect(
        posted.map(({ documentNumber, isDocumentNumberGiven }) => [
          documentNumber,
          isDocumentNumberGiven,
        ]),
      ).toEqual([
        ['PKT-2025-00001', true],
        ['PKT-2025-00002', false],
        ['PKT-2025-00004', true],
      ]);
    });

    it('gives a document dated since 2027 the next number of its sequence, as any other (QT-10)', async () => {
      await openJanuary(2027);
      const byHand = () =>
        save('2027-01-05', { documentNumberSource: EDocumentNumberSource.System, post: true });
      const before = await byHand();
      const moved = await save('2025-07-31', { documentDate: '2027-01-05' });

      const { posted } = await postBatch([moved]);
      const after = await byHand();

      expect(posted).toMatchObject([
        { id: moved, entryNumber: 'BT-2025-00001', documentNumber: 'PKT-2027-00002' },
      ]);
      const { Posted } = EJournalEntryStatus;
      expect(await numbersOf([before, moved, after])).toEqual([
        [Posted, 'BT-2027-00001', 'PKT-2027-00001'],
        [Posted, 'BT-2025-00001', 'PKT-2027-00002'],
        [Posted, 'BT-2027-00002', 'PKT-2027-00003'],
      ]);
    });

    it('keeps the numbers of a file, repeated or not, and refuses a document without one', async () => {
      const api = payrollApi(app, books.accountant);
      const { id } = payrollImportSchema.parse((await api.create([NV012, NV015, NV020])).data);
      const entries = payrollImportEntrySchema.array().parse((await api.entries(id)).data);
      const ids = entries.map((entry) => entry.id);
      const [first, second, third] = ids;
      await app.prisma.journalEntry.updateMany({
        where: { id: { in: [first ?? '', third ?? ''] } },
        data: { documentNumber: 'PC-07' },
      });

      const { posted, refused } = await postBatch(ids, { givesDocumentNumbers: false });

      expect(posted).toEqual([
        {
          id: first,
          entryNumber: 'BT-2025-00001',
          documentNumber: 'PC-07',
          isDocumentNumberGiven: false,
        },
        {
          id: third,
          entryNumber: 'BT-2025-00002',
          documentNumber: 'PC-07',
          isDocumentNumberGiven: false,
        },
      ]);
      expect(refused).toEqual([
        {
          id: second,
          issues: [
            expect.objectContaining({
              code: EJournalIssueCode.DocumentInfoMissing,
              params: { missing: ['documentNumber'] },
            }),
          ],
        },
      ]);
    });

    it('refuses each draft of a locked period, and writes nothing when none passes', async () => {
      const july = await save('2025-07-31');
      await lockPeriods([books.july.id]);

      const { posted, refused } = await postBatch([july]);

      expect(posted).toEqual([]);
      expect(refused).toEqual([
        {
          id: july,
          issues: [
            expect.objectContaining({
              code: EJournalIssueCode.PeriodNotOpen,
              params: { period: '2025-07' },
            }),
          ],
        },
      ]);
      expect(await app.prisma.accountBalance.count()).toBe(0);
      expect(await app.prisma.journalNumberCounter.count()).toBe(0);
      expect(await postBatch([])).toEqual({ posted: [], refused: [] });
    });
  });

  describe('cancelling', () => {
    it('cancels what is in the books, deletes the drafts left, passes over the rest', async () => {
      const draft = await save('2025-07-31');
      const july = await save('2025-07-31', { documentNumber: 'PC-01', post: true });
      const august = await save('2025-08-31', { documentNumber: 'PC-02', post: true });
      const alone = await save('2025-08-31', { documentNumber: 'PC-03', post: true });
      const { version } = await app.prisma.journalEntry.findUniqueOrThrow({ where: { id: alone } });
      const cancelled = await correctionsApi(app.api, books.accountant).cancel(alone, {
        version,
        reason: 'Sai số tiền',
      });
      expect(cancelled.status).toBe(200);
      expect(await statCounts()).toEqual([2]);

      const result = await cancelBatch([draft, alone, august, july]);

      expect(result).toEqual({ cancelledIds: [july, august], deletedDraftIds: [draft] });
      const { Cancelled } = EJournalEntryStatus;
      expect((await numbersOf([july, august, alone, draft])).map((row) => row?.[0])).toEqual([
        Cancelled,
        Cancelled,
        Cancelled,
        undefined,
      ]);
      const reasons = await app.prisma.journalEntry.findMany({
        orderBy: { entryNumberSeq: 'asc' },
        select: { cancelReason: true, revisions: { select: { revisionNo: true, kind: true } } },
      });
      expect(reasons.map(({ cancelReason }) => cancelReason)).toEqual([
        'Nhầm tháng',
        'Nhầm tháng',
        'Sai số tiền',
      ]);
      expect(reasons.map(({ revisions }) => revisions.length)).toEqual([1, 1, 1]);
      expect(await statCounts()).toEqual([]);
      expect(await compareBalances()).toEqual([]);

      const cancelAudits = (await auditsOf(EAuditAction.Cancel)).slice(1);
      expect(cancelAudits.map(({ objectId, after }) => [objectId, after])).toEqual([
        [july, expect.objectContaining({ reason: 'Nhầm tháng', revisionNo: 1, ...TRACE })],
        [august, expect.objectContaining({ reason: 'Nhầm tháng', revisionNo: 1, ...TRACE })],
      ]);
      const deleteAudits = await auditsOf(EAuditAction.Delete);
      expect(deleteAudits.map(({ objectId, before }) => [objectId, before])).toEqual([
        [draft, expect.objectContaining({ postingDate: '2025-07-31', totalAmount: 1_000_000 })],
      ]);
    });

    it('cancels none when a period is locked, and says each period once', async () => {
      const ids = [
        await save('2025-08-31', { documentNumber: 'PC-01', post: true }),
        await save('2025-07-31', { documentNumber: 'PC-02', post: true }),
        await save('2025-07-31', { documentNumber: 'PC-03', post: true }),
        await save('2025-07-31'),
      ];
      await lockPeriods([books.july.id, books.august.id]);
      const refuse = jest.fn(payrollImportErrors.cancelBlocked);

      await expect(cancelBatch(ids, refuse)).rejects.toThrow('The import cannot be cancelled now');

      expect(refuse).toHaveBeenCalledTimes(1);
      expect(
        refuse.mock.calls[0]?.[0].map(({ code, entryId, params }) => [code, entryId, params]),
      ).toEqual([
        [EJournalBlockerCode.PeriodLocked, undefined, { period: '2025-07' }],
        [EJournalBlockerCode.PeriodLocked, undefined, { period: '2025-08' }],
      ]);
      const { Posted, Draft } = EJournalEntryStatus;
      expect((await numbersOf(ids)).map((row) => row?.[0])).toEqual([
        Posted,
        Posted,
        Posted,
        Draft,
      ]);
    });

    it('goes through with no entry left in the books, whatever became of the periods', async () => {
      const draft = await save('2025-07-31');
      await lockPeriods([books.july.id]);

      expect(await cancelBatch([draft])).toEqual({ cancelledIds: [], deletedDraftIds: [draft] });
      expect(await cancelBatch([])).toEqual({ cancelledIds: [], deletedDraftIds: [] });
    });
  });
});
