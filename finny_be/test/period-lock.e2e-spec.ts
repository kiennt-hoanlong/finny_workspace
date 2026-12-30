import {
  EAuditModule,
  EAuditObjectType,
  EJournalAttachmentPurpose,
  EJournalIssueCode,
  ELedgerCheckType,
  EPermissionAction,
  EReconciliationRunStatus,
  IJournalEntry,
  IJournalEntryInput,
} from '@finny/shared';
import {
  AccountingPeriod,
  CompanyRole,
  ReconciliationRunStatus,
  VoucherType,
} from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { BalanceReconciliationService } from '../src/modules/journal/balance-reconciliation.service';
import { LedgerCheckRunsService } from '../src/modules/journal/ledger-check-runs.service';
import { EPeriodChange } from '../src/modules/journal/period-changes.rules';
import { EPeriodCheckResult, PeriodLockService } from '../src/modules/journal/period-lock.service';
import { allow } from './support/actors';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  consultingLines,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  OWN,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { issuesRefusalSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { lockPeriod, lockPeriodAfter, periodAskOf, reopenPeriod } from './support/period-lock';
import {
  addHolder,
  nightOf,
  postConsulting,
  readNotices,
  reconciliationApi,
  runNight,
  skewPayable,
} from './support/reconciliation';

const { View, Create, Update, Delete, Post, AmendPosted, ConfirmDifference } = EPermissionAction;

/**
 * What FIN-13 does for FIN-02 when a period is locked, opened again or checked (fin02-needs C1 to
 * C6, C12, C13, C15). `support/period-lock.ts` stands for the transaction of FIN-02.
 */
describe('Locking a period (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let ceoId: string;
  let api: ReturnType<typeof journalApi>;
  let periods: PeriodLockService;

  const january = () => periodAskOf(clerk, books.january.id);
  const february = () => periodAskOf(clerk, books.february.id);

  const createDraft = async (over: Partial<IJournalEntryInput> = {}): Promise<IJournalEntry> => {
    const reply = await api.create(entryOf(books, consultingLines(books), over));
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const postEntry = async (over: Partial<IJournalEntryInput> = {}): Promise<IJournalEntry> => {
    const reply = await api.create({ ...entryOf(books, consultingLines(books), over), post: true });
    expect(reply.status).toBe(201);
    const { entry, postResult } = savedJournalEntrySchema.parse(reply.data);
    expect(postResult?.posted).toBe(true);
    return entry;
  };

  const lockOk = async (ask = january()) => {
    const answer = await lockPeriod(app, ask);
    if (!answer.locked) {
      throw new Error(`Not locked: ${JSON.stringify(answer.conditions)}`);
    }
    return answer;
  };

  /** Numbers that start again every month: ZJT2701/0001. */
  const numberByMonth = async (): Promise<VoucherType> => {
    const type = await app.prisma.voucherType.create({
      data: { code: `${OWN}-PT`, name: 'Phiếu thu', retention: 'TEN_YEARS', defaultPrefix: 'PT' },
    });
    await app.prisma.numberingRule.create({
      data: {
        companyId: books.company.id,
        voucherTypeId: type.id,
        prefix: `${OWN}T`,
        pattern: '{PREFIX}{YY}{MM}/{SEQ}',
        seqLength: 4,
        resetCycle: 'MONTHLY',
        startNumber: 1,
        effectiveFrom: toDateColumn('2027-01-01'),
      },
    });
    return type;
  };

  const addPeriod = (number: number, from: string, to: string): Promise<AccountingPeriod> =>
    app.prisma.accountingPeriod.create({
      data: {
        companyId: books.company.id,
        fiscalYearId: books.year.id,
        number,
        startDate: toDateColumn(from),
        endDate: toDateColumn(to),
      },
    });
  const addDecember = () => addPeriod(12, '2027-12-01', '2027-12-31');

  const readSequences = (documentTypeId: string) =>
    app.prisma.documentNumberSequence.findMany({
      where: { companyId: books.company.id, documentTypeId },
      orderBy: { cycleKey: 'asc' },
      select: { cycleKey: true, lastIssued: true, closedByPeriodId: true },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
    periods = app.get(PeriodLockService);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    clerk = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Delete,
      Post,
      AmendPosted,
      ConfirmDifference,
    ]);
    await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [[EAuditModule.Fin02, View]]);
    ceoId = await addHolder(app, books.company, CompanyRole.CEO);
    // Whom the notice for administrators goes to: with none, it goes to the CEO.
    await addHolder(app, books.company, CompanyRole.COMPANY_ADMIN);
    api = journalApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('the conditions of QT-66 (C1, C2, C3)', () => {
    it('locks a sound period, and what it seals is what the checks work out again', async () => {
      await postEntry();
      await createDraft({ postingDate: '2027-02-03', documentDate: '2027-02-03' });

      const { runId } = await periods.reconcile(january());
      const answer = await lockPeriodAfter(app, january(), runId);

      expect(answer).toMatchObject({
        locked: true,
        checksum: expect.stringMatching(/^[0-9a-f]{64}$/) as unknown,
      });
      expect(
        await app.prisma.balanceReconciliationRun.findUniqueOrThrow({ where: { id: runId } }),
      ).toMatchObject({
        kind: 'PERIOD_LOCK',
        status: ReconciliationRunStatus.DONE,
        periodId: books.january.id,
        triggeredById: clerk.userId,
        discrepancyCount: 0,
      });
      expect(await periods.checkBooks(january())).toMatchObject({
        result: EPeriodCheckResult.Matched,
      });
      await runNight(app, new Date());
      const integrity = await reconciliationApi(app, clerk).readIntegrity();
      expect(integrity.data).toMatchObject({ openIncidents: [] });
    });

    it('tells every condition at once, and leaves the period open', async () => {
      const entryId = await postConsulting(app, books);
      await createDraft();
      await createDraft({ postingDate: '2027-01-31' });
      await skewPayable(app, books, 1_000);
      await app.prisma.journalEntry.update({
        where: { id: entryId },
        data: { description: 'Sửa ngoài Finny' },
      });
      await runNight(app, nightOf(25));

      const answer = await lockPeriod(app, january());

      expect(answer).toMatchObject({
        locked: false,
        conditions: {
          isMet: false,
          draftCount: 2,
          isReconciled: true,
          discrepancyCount: 1,
          openIncidents: [{ checkType: ELedgerCheckType.EntryChecksum }],
        },
      });
      expect(
        await app.prisma.accountingPeriod.findUniqueOrThrow({ where: { id: books.january.id } }),
      ).toMatchObject({ status: 'OPEN', ledgerHash: null, lockedAt: null });
    });

    it('counts a line marked by hand, one of an earlier period, and none of a later one', async () => {
      await postConsulting(app, books);
      await skewPayable(app, books, 1_000);
      await runNight(app, nightOf(25));
      const line = await app.prisma.balanceDiscrepancy.findFirstOrThrow({
        where: { companyId: books.company.id },
      });
      const marked = await reconciliationApi(app, clerk).resolve(line.id, {
        note: 'Đã xem, sẽ tính lại số dư',
        storedFileIds: [],
      });
      expect(marked.status).toBeLessThan(300);

      expect(await lockPeriod(app, january())).toMatchObject({
        locked: false,
        conditions: { discrepancyCount: 1 },
      });
      // The balance of January is carried into February.
      const ofFebruary = await lockPeriod(app, february());
      expect(ofFebruary.locked).toBe(false);

      await skewPayable(app, books, -1_000);
      await postConsulting(app, books, '2027-02-03');
      await app.prisma.accountBalance.updateMany({
        where: { periodId: books.february.id, accountId: books.accounts.payable.id },
        data: { credit: { increment: 500 } },
      });
      expect(await lockPeriod(app, january())).toMatchObject({ locked: true });
    });

    it('takes only a run asked for by the locking of this period, that ended', async () => {
      const { runId: other } = await periods.reconcile(february());
      expect(await lockPeriodAfter(app, january(), other)).toMatchObject({
        locked: false,
        conditions: { isMet: false, isReconciled: false, discrepancyCount: 0 },
      });

      const broken = jest
        .spyOn(app.get(BalanceReconciliationService), 'reconcile')
        .mockRejectedValueOnce(new Error('connection lost'));
      const { runId: failed } = await periods.reconcile(january());
      broken.mockRestore();

      expect(
        await app.prisma.balanceReconciliationRun.findUniqueOrThrow({ where: { id: failed } }),
      ).toMatchObject({ status: ReconciliationRunStatus.FAILED });
      expect(await lockPeriodAfter(app, january(), failed)).toMatchObject({
        locked: false,
        conditions: { isMet: false, isReconciled: false },
      });
      // Whoever pressed the button sees it: nobody else is told.
      expect(await readNotices(app, books.chiefAccountantId)).toEqual([]);
    });

    it('ends a run whose process died, and tells nobody', async () => {
      const runs = app.get(LedgerCheckRunsService);
      const started = new Date(Date.now() - 24 * 60 * 60_000);
      const lock = await runs.startPeriodLock(january(), started);
      const check = await runs.startPeriodCheck(january(), started);

      await runs.sweep(new Date());

      const [lockRun, checkRun] = await Promise.all([
        app.prisma.balanceReconciliationRun.findUniqueOrThrow({ where: { id: lock.id } }),
        app.prisma.ledgerIntegrityRun.findUniqueOrThrow({ where: { id: check.id } }),
      ]);
      expect([lockRun.status, checkRun.status]).toEqual([
        EReconciliationRunStatus.Failed,
        EReconciliationRunStatus.Failed,
      ]);
      expect(await readNotices(app, books.chiefAccountantId)).toEqual([]);
    });

    it('waits for a posting under way, and seals the entry it posts', async () => {
      const draft = await createDraft();
      const { runId } = await periods.reconcile(january());

      const [posted, answer] = await runInOrder(
        app,
        (tx) =>
          tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${books.accounts.payable.id} FOR UPDATE`,
        () => api.post(draft.id, draft.version),
        () => lockPeriodAfter(app, january(), runId),
      );

      expect(posted.status).toBe(200);
      expect(answer.locked).toBe(true);
      expect(await periods.checkBooks(january())).toMatchObject({
        result: EPeriodCheckResult.Matched,
      });
    });

    it('sees a draft saved while it waited for the period', async () => {
      const { runId } = await periods.reconcile(january());

      const [saved, answer] = await runInOrder(
        app,
        (tx) =>
          tx.$queryRaw`SELECT "id" FROM "accounts" WHERE "id" = ${books.accounts.payable.id} FOR UPDATE`,
        () => api.create(entryOf(books, consultingLines(books))),
        () => lockPeriodAfter(app, january(), runId),
      );

      expect(saved.status).toBe(201);
      expect(answer).toMatchObject({ locked: false, conditions: { draftCount: 1 } });
    });
  });

  describe('the sequences of document numbers (C6)', () => {
    const inMonth = (type: VoucherType, postingDate: string, documentDate = postingDate) => ({
      documentTypeId: type.id,
      postingDate,
      documentDate,
    });

    it('closes the month, used or not, keeps the year open, and gives no number after', async () => {
      const receipts = await numberByMonth();
      const { documentNumber } = await postEntry(inMonth(receipts, '2027-01-12'));
      expect(documentNumber).toBe(`${OWN}T2701/0001`);
      await postEntry();

      const { sequences } = await lockOk();

      expect(sequences).toEqual([
        {
          documentTypeId: receipts.id,
          documentTypeName: 'Phiếu thu',
          cycleKey: '2027-01',
          lastNumber: documentNumber,
        },
      ]);
      expect(await readSequences(books.voucherType.id)).toEqual([
        { cycleKey: '2027', lastIssued: 1, closedByPeriodId: null },
      ]);
      const [line] = await app.prisma.auditLog.findMany({
        where: { objectType: EAuditObjectType.DocumentNumberSequence },
      });
      expect(line?.after).toMatchObject({
        event: 'CLOSE',
        period: '2027-01',
        lastNumber: documentNumber,
      });

      // A document of January that arrives in February.
      const late = await api.create({
        ...entryOf(books, consultingLines(books), inMonth(receipts, '2027-02-03', '2027-01-30')),
        post: true,
      });
      const { entry } = savedJournalEntrySchema.parse(late.data);
      const refused = await api.post(entry.id, entry.version);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.DocumentSequenceClosed,
          params: {
            documentTypeName: 'Phiếu thu',
            cycleKey: '2027-01',
            lockedPeriod: '2027-01',
          },
        }),
      ]);
    });

    it('closes the year with its last period, for a type that gave no number too', async () => {
      const december = periodAskOf(clerk, (await addDecember()).id);

      const { sequences } = await lockOk(december);

      expect(sequences).toContainEqual({
        documentTypeId: books.voucherType.id,
        documentTypeName: 'Phiếu kế toán',
        cycleKey: '2027',
        lastNumber: null,
      });
      expect(await readSequences(books.voucherType.id)).toEqual([
        { cycleKey: '2027', lastIssued: 0, closedByPeriodId: december.periodId },
      ]);
      // Nobody can be told of a last number there is none of.
      expect(
        await app.prisma.auditLog.count({
          where: { objectType: EAuditObjectType.DocumentNumberSequence },
        }),
      ).toBe(0);

      await reopenPeriod(app, december);
      expect(await readSequences(books.voucherType.id)).toEqual([]);
    });

    it('closes a year of fourteen periods with the last, not the twelfth nor a December before (QT-10 g)', async () => {
      // The first fiscal year of a company, from 15/11/2027 to 31/12/2028.
      await app.prisma.accountingPeriod.deleteMany({ where: { fiscalYearId: books.year.id } });
      await app.prisma.fiscalYear.update({
        where: { id: books.year.id },
        data: {
          year: 2028,
          startDate: toDateColumn('2027-11-15'),
          endDate: toDateColumn('2028-12-31'),
        },
      });
      const lock = async (number: number, from: string, to: string) => {
        const period = periodAskOf(clerk, (await addPeriod(number, from, to)).id);
        return { period, sequences: (await lockOk(period)).sequences };
      };

      await lock(2, '2027-12-01', '2027-12-31');
      await lock(12, '2028-10-01', '2028-10-31');
      expect(await readSequences(books.voucherType.id)).toEqual([]);

      const { period, sequences } = await lock(14, '2028-12-01', '2028-12-31');
      expect(sequences).toContainEqual({
        documentTypeId: books.voucherType.id,
        documentTypeName: 'Phiếu kế toán',
        cycleKey: '2028',
        lastNumber: null,
      });
      expect(await readSequences(books.voucherType.id)).toEqual([
        { cycleKey: '2028', lastIssued: 0, closedByPeriodId: period.periodId },
      ]);
    });

    it('opens again with the period, and goes on from the last number', async () => {
      const receipts = await numberByMonth();
      await postEntry(inMonth(receipts, '2027-01-12'));
      await lockOk();

      expect(await reopenPeriod(app, january())).toEqual([
        expect.objectContaining({ cycleKey: '2027-01', lastNumber: `${OWN}T2701/0001` }),
      ]);

      const { documentNumber } = await postEntry(inMonth(receipts, '2027-01-13'));
      expect(documentNumber).toBe(`${OWN}T2701/0002`);
      expect((await lockOk()).sequences).toEqual([
        expect.objectContaining({ cycleKey: '2027-01', lastNumber: `${OWN}T2701/0002` }),
      ]);
    });

    it('takes turns with a posting that wants a number of the month', async () => {
      const receipts = await numberByMonth();
      await postEntry(inMonth(receipts, '2027-01-12'));
      const late = inMonth(receipts, '2027-02-03', '2027-01-30');
      const [first, second] = [await createDraft(late), await createDraft(late)];
      const holdSequence = (tx: Parameters<Parameters<typeof runInOrder>[1]>[0]) =>
        tx.$queryRaw`
          SELECT "id" FROM "document_number_sequences"
          WHERE "documentTypeId" = ${receipts.id} FOR UPDATE`;
      const { runId } = await periods.reconcile(january());

      const [posted, answer] = await runInOrder(
        app,
        holdSequence,
        () => api.post(first.id, first.version),
        () => lockPeriodAfter(app, january(), runId),
      );
      expect(posted.status).toBe(200);
      expect(answer).toMatchObject({
        locked: true,
        sequences: [{ lastNumber: `${OWN}T2701/0002` }],
      });

      await reopenPeriod(app, january());
      const { runId: again } = await periods.reconcile(january());
      const [locked, refused] = await runInOrder(
        app,
        holdSequence,
        () => lockPeriodAfter(app, january(), again),
        () => api.post(second.id, second.version),
      );
      expect(locked).toMatchObject({
        locked: true,
        sequences: [{ lastNumber: `${OWN}T2701/0002` }],
      });
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([
        expect.objectContaining({ code: EJournalIssueCode.DocumentSequenceClosed }),
      ]);
    });
  });

  it('lists what changed between two locks, by entry number (C5)', async () => {
    const asClerk = { token: clerk.token, companyId: clerk.companyId };
    const [kept, amended, cancelled, moved] = [
      await postEntry(),
      await postEntry(),
      await postEntry(),
      await postEntry(),
    ];
    const first = await lockOk();
    await reopenPeriod(app, january());
    const amend = (entry: IJournalEntry, over: object) =>
      app.api.post(`/journal-entries/${entry.id}/amend`, {
        ...asClerk,
        body: {
          version: entry.version,
          reason: 'Sửa theo hóa đơn',
          entry: {
            postingDate: entry.postingDate,
            documentDate: entry.documentDate,
            description: entry.description,
            currencyCode: entry.currencyCode,
            templateId: null,
            inputMode: entry.inputMode,
            lines: consultingLines(books).map((line, index) => ({
              ...line,
              id: entry.lines[index]?.id,
            })),
            attachments: [],
            cashFlowOverrides: [],
            ...over,
          },
        },
      });
    expect((await amend(amended, { description: 'Chi phí tư vấn, bản sửa' })).status).toBe(200);
    expect((await amend(moved, { postingDate: '2027-02-03' })).status).toBe(200);
    const cancelling = await app.api.post(`/journal-entries/${cancelled.id}/cancel`, {
      ...asClerk,
      body: { version: cancelled.version, reason: 'Lập nhầm' },
    });
    expect(cancelling.status).toBe(200);
    const added = await postEntry();

    const second = await lockOk();

    expect(second.checksum).not.toBe(first.checksum);
    const window = { periodId: books.january.id, from: first.at, to: second.at };
    const changed = await periods.findChangedEntries(app.prisma, books.company.id, window);
    const inPlace = { movedFromPeriodId: null, movedToPeriodId: null };
    expect(changed).toEqual([
      {
        journalEntryId: amended.id,
        entryNumber: 'BT-2027-00002',
        change: EPeriodChange.Amended,
        ...inPlace,
      },
      {
        journalEntryId: cancelled.id,
        entryNumber: 'BT-2027-00003',
        change: EPeriodChange.Cancelled,
        ...inPlace,
      },
      {
        journalEntryId: moved.id,
        entryNumber: 'BT-2027-00004',
        change: EPeriodChange.Amended,
        movedFromPeriodId: null,
        movedToPeriodId: books.february.id,
      },
      {
        journalEntryId: added.id,
        entryNumber: 'BT-2027-00005',
        change: EPeriodChange.Added,
        ...inPlace,
      },
    ]);
    expect(changed.map(({ journalEntryId }) => journalEntryId)).not.toContain(kept.id);
  });

  it('adds up the cash lines with no indicator yet (C12)', async () => {
    const { expense, bank } = books.accounts;
    const paid = (amount: number) => [
      lineOf(expense, { debit: amount }),
      lineOf(bank, { credit: amount }, { fundSourceId: books.vietcombankId }),
    ];
    await postEntry({ lines: paid(5_000_000) });
    await postEntry({ lines: paid(2_500_000) });
    await postEntry({ lines: paid(9_000_000), postingDate: '2027-02-03' });
    await createDraft({ lines: paid(1_000_000) });

    expect(
      await periods.readUnclassifiedCash(app.prisma, books.company.id, books.january.id),
    ).toEqual({ lineCount: 2, amount: 7_500_000 });
  });

  it('names the files of this period and of no other (C15)', async () => {
    const store = () => storeEvidence(app, books.company.id, clerk.userId);
    const [own, shared, detached] = [await store(), await store(), await store()];
    const attachmentsOf = (...ids: string[]) => ({
      attachments: ids.map((storedFileId) => ({
        storedFileId,
        purpose: EJournalAttachmentPurpose.Evidence,
        fileCategory: null,
        note: null,
      })),
    });
    const entry = await postEntry(attachmentsOf(own.id, shared.id, detached.id));
    await postEntry({ ...attachmentsOf(shared.id), postingDate: '2027-02-03' });
    await app.prisma.journalEntryAttachment.updateMany({
      where: { journalEntryId: entry.id, storedFileId: detached.id },
      data: { detachedAt: new Date(), detachedById: clerk.userId, detachReason: 'Gắn nhầm' },
    });

    expect(
      await periods.findFilesOfPeriodOnly(app.prisma, books.company.id, books.january.id),
    ).toEqual([own.id]);
  });

  describe('"Kiểm tra sổ" (C13)', () => {
    it('opens an incident and tells the CEO who pressed, once', async () => {
      await postEntry();
      await postEntry({ postingDate: '2027-02-03' });
      expect(await periods.checkBooks(january())).toBeNull();
      await lockOk();
      await app.prisma.accountingPeriod.update({
        where: { id: books.january.id },
        data: { ledgerHash: 'f'.repeat(64) },
      });

      const pressedAt = new Date('2027-02-15T03:00:00.000Z');
      const checked = await periods.checkBooks(january(), () => pressedAt);
      const again = await periods.checkBooks(january(), () => new Date('2027-02-15T04:00:00.000Z'));

      expect([checked?.result, again?.result]).toEqual([
        EPeriodCheckResult.Changed,
        EPeriodCheckResult.Changed,
      ]);
      expect(await readNotices(app, ceoId)).toEqual([
        `Kế toán trưởng vừa bấm Kiểm tra sổ kỳ 01/2027 của ${books.company.name} lúc 10:00 15/02/2027: mã kiểm tra sổ không khớp, sổ đã bị thay đổi sau khi khóa kỳ. Hệ thống đã mở sự cố sửa dữ liệu. Hãy mở sự cố để theo dõi`,
      ]);
      const integrity = await reconciliationApi(app, clerk).readIntegrity();
      expect(integrity.data).toMatchObject({
        openIncidents: [{ checkType: ELedgerCheckType.PeriodChecksum }],
      });
      // The next period cannot be locked over it.
      expect(await lockPeriod(app, february())).toMatchObject({
        locked: false,
        conditions: { openIncidents: [{ checkType: ELedgerCheckType.PeriodChecksum }] },
      });
    });

    it('closes no incident: a period that is right says nothing of the others', async () => {
      const entry = await postEntry({ postingDate: '2027-02-03' });
      await lockOk();
      await app.prisma.journalEntry.update({
        where: { id: entry.id },
        data: { description: 'Sửa ngoài Finny' },
      });
      await runNight(app, new Date(Date.now() - 60 * 60_000));

      expect(await periods.checkBooks(january())).toMatchObject({
        result: EPeriodCheckResult.Matched,
      });

      const integrity = await reconciliationApi(app, clerk).readIntegrity();
      expect(integrity.data).toMatchObject({
        openIncidents: [{ checkType: ELedgerCheckType.EntryChecksum }],
      });
    });
  });
});
