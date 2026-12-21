import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPermissionAction,
  IJournalEntry,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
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
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import {
  issuesRefusalSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { holdBooks } from './support/reconciliation';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

type TTx = Prisma.TransactionClient;

/**
 * FIN-13 rule matrix, section 3, pairs 1, 2, 4 and 5: two writes to the same entry or period at
 * once, each pair forced in both orders. What the books hold afterwards is what was checked.
 */
describe('Journal entries: writes that overlap (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;

  const createDraft = async (body: object = entryOf(books, consultingLines(books))) => {
    const reply = await api.create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const holdEntry = (id: string) => (tx: TTx) =>
    tx.$queryRaw`SELECT "id" FROM "journal_entries" WHERE "id" = ${id} FOR UPDATE`;

  /** What FIN-02 will do when a period is locked (fin02-needs, group C). */
  const lockJanuary = (db: TTx) =>
    db.accountingPeriod.update({ where: { id: books.january.id }, data: { status: 'LOCKED' } });

  const readRow = (id: string) =>
    app.prisma.journalEntry.findUnique({
      where: { id },
      select: { status: true, entryNumber: true, totalAmount: true, version: true },
    });

  /** The totals kept for 331, the account every entry here goes through, a row per month. */
  const readPayable = async () => {
    const rows = await app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id, accountId: books.accounts.payable.id },
      orderBy: { period: { startDate: 'asc' } },
      select: { debit: true, credit: true },
    });
    return rows.map(({ debit, credit }) => [debit.toNumber(), credit.toNumber()]);
  };

  /** The payment of P1-S2 saved over the draft of P1-S1: other accounts, another amount. */
  const saveOver = (draft: IJournalEntry) =>
    api.update(draft.id, { ...entryOf(books, paymentLines(books)), version: draft.version });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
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
    ]);
    api = journalApi(app.api, clerk);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('posting and saving the same draft (pair 1)', () => {
    it('posts what was read, and refuses the save that came after', async () => {
      const draft = await createDraft();

      const [posting, saving] = await runInOrder(
        app,
        holdEntry(draft.id),
        () => api.post(draft.id, draft.version),
        () => saveOver(draft),
      );

      expect(posting.status).toBe(200);
      expect(saving.status).toBe(409);
      expect(mentionsSchema.parse(saving.body)).toMatchObject({
        code: EApiErrorCode.JournalEntryNotDraft,
        mentions: [EJournalEntryStatus.Posted, 'BT-2027-00001'],
      });
      expect((await readRow(draft.id))?.totalAmount.toNumber()).toBe(33_000_000);
      expect(await readPayable()).toEqual([[0, 33_000_000]]);
    });

    it('saves first, and never posts lines the person posting has not seen', async () => {
      const draft = await createDraft();

      const [saving, posting] = await runInOrder(
        app,
        holdEntry(draft.id),
        () => saveOver(draft),
        () => api.post(draft.id, draft.version),
      );

      expect(saving.status).toBe(200);
      expect(posting.status).toBe(409);
      expect(posting.code).toBe(EApiErrorCode.JournalEntryStale);
      const row = await readRow(draft.id);
      expect(row).toMatchObject({ status: EJournalEntryStatus.Draft, entryNumber: null });
      expect(row?.totalAmount.toNumber()).toBe(20_000_000);
      expect(await readPayable()).toEqual([]);
    });
  });

  describe('posting and deleting the same draft (pair 2)', () => {
    it('keeps the entry once it is posted', async () => {
      const draft = await createDraft();

      const [posting, deleting] = await runInOrder(
        app,
        holdEntry(draft.id),
        () => api.post(draft.id, draft.version),
        () => api.remove(draft.id, draft.version),
      );

      expect(posting.status).toBe(200);
      expect(deleting.status).toBe(409);
      expect(deleting.code).toBe(EApiErrorCode.JournalEntryNotDraft);
      expect(await readRow(draft.id)).toMatchObject({
        status: EJournalEntryStatus.Posted,
        entryNumber: 'BT-2027-00001',
      });
    });

    it('gives no number to a draft deleted first: the next entry takes it', async () => {
      const draft = await createDraft();
      const next = await createDraft();

      const [deleting, posting] = await runInOrder(
        app,
        holdEntry(draft.id),
        () => api.remove(draft.id, draft.version),
        () => api.post(draft.id, draft.version),
      );

      expect(deleting.status).toBe(204);
      expect(posting.status).toBe(404);
      expect(posting.code).toBe(EApiErrorCode.JournalEntryNotFound);
      const posted = await api.post(next.id, next.version);
      expect(postedJournalEntrySchema.parse(posted.data).entry).toMatchObject({
        entryNumber: 'BT-2027-00001',
        documentNumber: 'PKT-2027-00001',
      });
    });
  });

  describe('writing in a period and locking it (pair 4)', () => {
    /** A write past its period and waiting for its accounts, then the lock of the period. */
    const lockBehind = async <TReply>(write: () => Promise<TReply>) => {
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`
          SELECT "id" FROM "accounts" WHERE "id" = ${books.accounts.payable.id} FOR UPDATE`,
      );
      const writing = write();
      await waitForBlocked(app, 1);
      const locking = app.prisma.$transaction(async (tx) => {
        await lockJanuary(tx);
        // What FIN-02 asks before it goes on (C2), with the period held.
        return tx.journalEntry.count({
          where: { periodId: books.january.id, status: EJournalEntryStatus.Draft },
        });
      });
      await waitForBlocked(app, 2);
      await letGo();
      return Promise.all([writing, locking]);
    };

    /** The lock of the period made and not saved yet, then a write that finds it. */
    const writeBehind = async <TReply>(write: () => Promise<TReply>) => {
      const letGo = await holdRows(app, lockJanuary);
      const writing = write();
      await waitForBlocked(app, 1);
      await letGo();
      return writing;
    };

    it('lets a posting that holds the period finish: the lock finds no draft', async () => {
      const draft = await createDraft();

      const [posting, draftCount] = await lockBehind(() => api.post(draft.id, draft.version));

      expect(posting.status).toBe(200);
      expect(draftCount).toBe(0);
      expect(await readPayable()).toEqual([[0, 33_000_000]]);
    });

    it('refuses a posting once the period is locked, and gives no number', async () => {
      const draft = await createDraft();

      const posting = await writeBehind(() => api.post(draft.id, draft.version));

      expect(posting.status).toBe(409);
      expect(mentionsSchema.parse(posting.body)).toMatchObject({
        code: EApiErrorCode.PeriodLocked,
        mentions: ['2027-01'],
      });
      expect(await readRow(draft.id)).toMatchObject({
        status: EJournalEntryStatus.Draft,
        entryNumber: null,
      });
      expect(await readPayable()).toEqual([]);
    });

    it('shows the lock a draft being saved in the period', async () => {
      const [saving, draftCount] = await lockBehind(() =>
        api.create(entryOf(books, consultingLines(books))),
      );

      expect(saving.status).toBe(201);
      expect(draftCount).toBe(1);
    });

    it('saves no draft in a period locked first', async () => {
      const saving = await writeBehind(() => api.create(entryOf(books, consultingLines(books))));

      expect(saving.status).toBe(422);
      expect(issuesRefusalSchema.parse(saving.body).details).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.PeriodNotOpen,
          params: { period: '2027-01' },
        }),
      ]);
      expect(await app.prisma.journalEntry.count()).toBe(0);
    });
  });

  it('makes one reversal when two people reverse the same entry at once (pair 5)', async () => {
    const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, []);
    const draft = await createDraft();
    const posted = await api.post(draft.id, draft.version);
    const { entry } = postedJournalEntrySchema.parse(posted.data);
    const reverseAs = async (person: IClerk) => {
      const basis = await storeEvidence(app, books.company.id, person.userId);
      return app.api.post(`/journal-entries/${entry.id}/reversal`, {
        token: person.token,
        companyId: person.companyId,
        headers: { 'Idempotency-Key': randomUUID() },
        body: {
          version: entry.version,
          postingDate: '2027-02-05',
          reversalBasis: 'Biên bản đối chiếu công nợ số 12',
          basisFileIds: [basis.id],
        },
      });
    };
    const letGo = await holdBooks(app, books.company.id);
    const reversing = Promise.all([reverseAs(clerk), reverseAs(other)]);
    await waitForBlocked(app, 2);
    await letGo();

    const replies = await reversing;

    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
    const reversals = await app.prisma.journalEntry.findMany({
      where: { reversesEntryId: entry.id },
      select: { id: true, status: true, entryNumber: true },
    });
    expect(reversals).toEqual([
      expect.objectContaining({
        status: EJournalEntryStatus.Posted,
        entryNumber: 'BT-2027-00002',
      }),
    ]);
    const refused = replies.find(({ status }) => status === 409);
    expect(mentionsSchema.parse(refused?.body)).toMatchObject({
      code: EApiErrorCode.JournalEntryReversalExists,
      mentions: [reversals[0]?.id],
    });
    // January keeps the entry, February undoes it, once.
    expect(await readPayable()).toEqual([
      [0, 33_000_000],
      [33_000_000, 0],
    ]);
  });
});
