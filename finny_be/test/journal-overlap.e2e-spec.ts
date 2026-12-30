import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditModule,
  EJournalEntryStatus,
  EJournalIssueCode,
  EPermissionAction,
  IJournalEntry,
  TAmendedJournalEntry,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { z } from 'zod';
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
  openJournalBooks,
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { readChangeByCaller } from './support/journal-changes';
import {
  issuesRefusalSchema,
  journalEntrySchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { holdRows, runInOrder, waitForBlocked } from './support/overlap';
import { holdBooks } from './support/reconciliation';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;

type TTx = Prisma.TransactionClient;

const reversedSchema = z.object({ entry: journalEntrySchema });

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
      const refusal = await readChangeByCaller(app, draft.id);
      expect(refusal.mentions[0]).toBe('BT-2027-00001');
      expect(mentionsSchema.parse(saving.body)).toMatchObject(refusal);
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
      expect(mentionsSchema.parse(posting.body)).toMatchObject(
        await readChangeByCaller(app, draft.id),
      );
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
      expect(deleting.code).toBe(EApiErrorCode.JournalEntryChangedByYou);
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
      expect(posting.status).toBe(409);
      expect(posting.code).toBe(EApiErrorCode.JournalEntryRemoved);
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

  describe('saving an entry made from a sample entry being deleted (FIN-02 US-09 E09)', () => {
    let sampleId: string;

    beforeEach(async () => {
      const sample = await app.prisma.sampleEntry.create({
        data: { code: 'NV060', name: 'Trả tiền thuê kho' },
      });
      sampleId = sample.id;
    });

    const madeFromSample = () => entryOf(books, consultingLines(books), { templateId: sampleId });

    /** The sample entry deleted and not committed yet, then a write that names it. */
    const writeBehindDelete = async <TReply>(write: () => Promise<TReply>) => {
      const letGo = await holdRows(app, (tx) => tx.sampleEntry.delete({ where: { id: sampleId } }));
      const writing = write();
      await waitForBlocked(app, 1);
      await letGo();
      return writing;
    };

    it('refuses a new draft, and saves nothing', async () => {
      const saving = await writeBehindDelete(() => api.create(madeFromSample()));

      expect([saving.status, saving.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(await app.prisma.journalEntry.count()).toBe(0);
    });

    it('refuses the save of a draft, which stays as it was', async () => {
      const draft = await createDraft();

      const saving = await writeBehindDelete(() =>
        api.update(draft.id, { ...madeFromSample(), version: draft.version }),
      );

      expect([saving.status, saving.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(await readRow(draft.id)).toMatchObject({ version: draft.version });
    });

    it('refuses the amendment of a posted entry, which stays as it was', async () => {
      const draft = await createDraft();
      const posted = await api.post(draft.id, draft.version);
      const { entry } = postedJournalEntrySchema.parse(posted.data);
      const sent = madeFromSample();
      const amended: TAmendedJournalEntry = {
        postingDate: sent.postingDate,
        documentDate: sent.documentDate,
        description: sent.description,
        currencyCode: sent.currencyCode,
        templateId: sampleId,
        inputMode: sent.inputMode,
        lines: sent.lines,
        attachments: [],
        cashFlowOverrides: [],
      };

      const amending = await writeBehindDelete(() =>
        app.api.post(`/journal-entries/${entry.id}/amend`, {
          token: clerk.token,
          companyId: clerk.companyId,
          body: { version: entry.version, reason: 'Chọn lại nghiệp vụ mẫu', entry: amended },
        }),
      );

      expect([amending.status, amending.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
      expect(await readRow(entry.id)).toMatchObject({ version: entry.version });
      expect(await readPayable()).toEqual([[0, 33_000_000]]);
    });

    it('saves the draft that came first: the delete waits, then is refused', async () => {
      await allow(app, CompanyRole.CHIEF_ACCOUNTANT, [
        [EAuditModule.Fin02, View],
        [EAuditModule.Fin02, Delete],
      ]);
      const letGo = await holdRows(
        app,
        (tx) => tx.$queryRaw`SELECT "id" FROM "audit_log_head" FOR UPDATE`,
      );
      const saving = api.create(madeFromSample());
      await waitForBlocked(app, 1);
      const deleting = app.api.delete(`/sample-entries/${sampleId}`, {
        token: clerk.token,
        companyId: clerk.companyId,
      });
      await waitForBlocked(app, 2);
      await letGo();

      expect((await saving).status).toBe(201);
      expect((await deleting).code).toBe(EApiErrorCode.SampleEntryInUse);
    });
  });

  const postOne = async () => {
    const draft = await createDraft();
    const posted = await api.post(draft.id, draft.version);
    return postedJournalEntrySchema.parse(posted.data).entry;
  };

  /** "Ghi đảo" of `entry` as `person`, with a file of their own: each call sends it once more. */
  const prepareReversal = async (entry: IJournalEntry, person: IClerk) => {
    const basis = await storeEvidence(app, books.company.id, person.userId);
    const request = {
      token: person.token,
      companyId: person.companyId,
      headers: { 'Idempotency-Key': randomUUID() },
      body: {
        version: entry.version,
        postingDate: '2027-02-05',
        reversalBasis: 'Biên bản đối chiếu công nợ số 12',
        basisFileIds: [basis.id],
      },
    };
    return () => app.api.post(`/journal-entries/${entry.id}/reversal`, request);
  };

  /** Both sent while the books are held: neither has read anything before the other waits. */
  const sendTogether = async <TReply>(sends: [() => Promise<TReply>, () => Promise<TReply>]) => {
    const letGo = await holdBooks(app, books.company.id);
    const sending = Promise.all(sends.map((send) => send()));
    await waitForBlocked(app, sends.length);
    await letGo();
    return sending;
  };

  const readReversals = (id: string) =>
    app.prisma.journalEntry.findMany({
      where: { reversesEntryId: id },
      select: { status: true, entryNumber: true },
    });

  it('makes one reversal of a request sent twice at once, and answers it to both', async () => {
    const entry = await postOne();
    const send = await prepareReversal(entry, clerk);

    const replies = await sendTogether([send, send]);

    expect(replies.map(({ status }) => status)).toEqual([201, 201]);
    const [first, second] = replies.map(({ data }) => reversedSchema.parse(data).entry);
    expect(first).toEqual(second);
    expect(await readReversals(entry.id)).toEqual([
      { status: EJournalEntryStatus.Posted, entryNumber: first?.entryNumber },
    ]);
  });

  it('makes one reversal when two people reverse the same entry at once (pair 5)', async () => {
    const other = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, []);
    const entry = await postOne();

    const replies = await sendTogether([
      await prepareReversal(entry, clerk),
      await prepareReversal(entry, other),
    ]);

    expect(replies.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await readReversals(entry.id)).toEqual([
      { status: EJournalEntryStatus.Posted, entryNumber: 'BT-2027-00002' },
    ]);
    // The one who came second is told who was first (UC 4.5 4b).
    const { updatedAt, updatedBy } = await app.prisma.journalEntry.findUniqueOrThrow({
      where: { id: entry.id },
      select: { updatedAt: true, updatedBy: { select: { name: true } } },
    });
    const refused = replies.find(({ status }) => status === 409);
    expect(mentionsSchema.parse(refused?.body)).toMatchObject({
      code: EApiErrorCode.JournalEntryChanged,
      mentions: [
        entry.entryNumber,
        updatedBy.name,
        CompanyRole.CHIEF_ACCOUNTANT,
        updatedAt.toISOString(),
      ],
    });
    // January keeps the entry, February undoes it, once.
    expect(await readPayable()).toEqual([
      [0, 33_000_000],
      [33_000_000, 0],
    ]);
  });
});
