import { randomUUID } from 'node:crypto';
import {
  EJournalEntryInputMode,
  EPermissionAction,
  ICashFlowOverrideInput,
  IJournalEntry,
  IJournalEntryInput,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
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
import { readChangeByCaller, readChangeByOther } from './support/journal-changes';
import {
  correctionsApi,
  evidenceOf,
  reversalOf,
  reversedSchema,
  sentBack,
  sentLineOf,
} from './support/journal-corrections';
import { savedJournalEntrySchema } from './support/journal-schemas';
import { waitForBlocked } from './support/overlap';
import { addHolder, holdBooks } from './support/reconciliation';
import { mentionsSchema } from './support/schemas';

const { View, Create, Update, Post, AmendPosted } = EPermissionAction;

type TCorrection = 'amend' | 'cancel' | 'reverse';
type TOver = Record<string, unknown>;

/**
 * FIN-01 mục 6 dòng 7 for UC 4.5: "Sửa", "Hủy bút toán" and "Ghi đảo" sent again by whoever made
 * them, as after an answer that never came, get the first answer and write nothing.
 */
describe('Journal entries: a correction sent again (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let corrector: IClerk;

  const storeFile = async () => (await storeEvidence(app, books.company.id, corrector.userId)).id;

  const postEntry = async (
    lines = consultingLines(books),
    over: Partial<IJournalEntryInput> = {},
  ): Promise<IJournalEntry> => {
    const body = { ...entryOf(books, lines, over), post: true };
    const reply = await journalApi(app.api, corrector).create(body);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  /** What the page sends for each correction of `entry`, a new file with it where it takes one. */
  const fillIn = async (route: TCorrection, entry: IJournalEntry): Promise<TOver> => {
    const { version } = entry;
    if (route === 'cancel') return { version, reason: ' Nhập trùng ' };
    const fileId = await storeFile();
    if (route === 'reverse') {
      return reversalOf(entry, fileId, { reversalBasis: ' Biên bản số 12 ' });
    }
    const [expense, ...others] = entry.lines.map(sentLineOf);
    if (expense === undefined) throw new Error('The entry has no line');
    // A line and a file the first time adds: neither has an id when it is sent again.
    const lines = [
      { ...expense, debit: expense.debit - 1_000 },
      { ...expense, id: undefined, debit: 1_000, description: ' Đợt hai ' },
      ...others,
    ];
    const over = { description: ' Chi phí tư vấn ', lines, attachments: [evidenceOf(fileId)] };
    return { version, reason: ' Tách theo hóa đơn ', entry: sentBack(entry, over) };
  };

  /** Everything a correction writes: the same before and after a request that writes nothing. */
  const readWritten = async () => {
    const { prisma } = app;
    return {
      entries: await prisma.journalEntry.findMany({
        orderBy: { createdAt: 'asc' },
        select: { id: true, status: true, version: true, updatedAt: true },
      }),
      balances: await prisma.accountBalance.findMany({
        orderBy: [{ accountId: 'asc' }, { periodId: 'asc' }],
        select: { accountId: true, periodId: true, debit: true, credit: true },
      }),
      suggestions: await prisma.postingSuggestionStat.findMany({
        orderBy: { id: 'asc' },
        select: { id: true, useCount: true },
      }),
      revisions: await prisma.journalEntryRevision.count(),
      files: await prisma.journalEntryAttachment.count(),
      notices: await prisma.notificationOutbox.count(),
      log: await prisma.auditLog.count(),
    };
  };

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    corrector = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Update,
      Post,
      AmendPosted,
    ]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it.each<TCorrection>(['amend', 'cancel', 'reverse'])(
    'answers "%s" as the first time, sent twice at once or after its period was locked',
    async (route) => {
      await addHolder(app, books.company, CompanyRole.CEO);
      const entry = await postEntry();
      const body = await fillIn(route, entry);
      const send = () => correctionsApi(app.api, corrector)[route](entry.id, body);

      const letGo = await holdBooks(app, books.company.id);
      const sending = Promise.all([send(), send()]);
      await waitForBlocked(app, 2);
      await letGo();
      const [first, second] = await sending;
      const written = await readWritten();
      await app.prisma.accountingPeriod.updateMany({
        where: { companyId: books.company.id },
        data: { status: 'LOCKED' },
      });
      const third = await send();

      expect(first.status).toBe(route === 'reverse' ? 201 : 200);
      expect([second.status, second.data]).toEqual([first.status, first.data]);
      // The entry is answered as it is by now: in a locked period.
      expect(third.status).toBe(first.status);
      expect(written.entries).toHaveLength(route === 'reverse' ? 2 : 1);
      expect(written.entries[0]).toMatchObject({ id: entry.id, version: entry.version + 1 });
      expect(await readWritten()).toEqual(written);
    },
  );

  it.each<[TCorrection, string, (entry: IJournalEntry) => TOver]>([
    ['amend', 'another reason', () => ({ reason: 'Tách theo hợp đồng' })],
    [
      'amend',
      'another content',
      (entry) => ({ entry: sentBack(entry, { description: 'Phí tư vấn' }) }),
    ],
    ['cancel', 'another reason', () => ({ reason: 'Lập nhầm' })],
  ])('tells "%s" with %s that the entry changed (MSG-CHUNG-03)', async (route, _what, typed) => {
    const entry = await postEntry();
    const body = await fillIn(route, entry);
    const send = (over: TOver) =>
      correctionsApi(app.api, corrector)[route](entry.id, { ...body, ...over });
    await send({});
    const written = await readWritten();

    const other = await send(typed(entry));

    expect(other.status).toBe(409);
    expect(mentionsSchema.parse(other.body)).toMatchObject(await readChangeByCaller(app, entry.id));
    expect(await readWritten()).toEqual(written);
  });

  it('does not take an amendment with an indicator chosen by hand for the one made', async () => {
    const entry = await postEntry();
    const send = (cashFlowOverrides: ICashFlowOverrideInput[]) =>
      correctionsApi(app.api, corrector).amend(entry.id, {
        version: entry.version,
        reason: 'Sửa diễn giải',
        entry: sentBack(entry, { description: 'Phí tư vấn', cashFlowOverrides }),
      });
    expect((await send([])).status).toBe(200);
    const written = await readWritten();

    const other = await send([
      { lineNo: 1, groupNo: 1, contraAccountText: '331', indicatorId: randomUUID() },
    ]);

    expect(other.status).toBe(409);
    expect(mentionsSchema.parse(other.body)).toMatchObject(await readChangeByCaller(app, entry.id));
    expect(await readWritten()).toEqual(written);
  });

  it.each<[string, (fileId: string) => TOver]>([
    ['date', () => ({ postingDate: '2027-02-06' })],
    ['basis', () => ({ reversalBasis: 'Biên bản số 13' })],
    ['file', (fileId) => ({ basisFileIds: [fileId] })],
  ])(
    'does not take a reversal with another %s for the one made, under its key or not (MSG-CHUNG-03)',
    async (_what, typed) => {
      const entry = await postEntry();
      const { reverse } = correctionsApi(app.api, corrector);
      const key = randomUUID();
      const body = reversalOf(entry, await storeFile());
      expect((await reverse(entry.id, body, key)).status).toBe(201);
      const written = await readWritten();
      const changed = { ...body, ...typed(await storeFile()) };

      const [sameKey, newKey] = [
        await reverse(entry.id, changed, key),
        await reverse(entry.id, changed),
      ];

      const told = await readChangeByCaller(app, entry.id);
      expect([sameKey.status, newKey.status]).toEqual([409, 409]);
      expect(mentionsSchema.parse(sameKey.body)).toMatchObject(told);
      expect(mentionsSchema.parse(newKey.body)).toMatchObject(told);
      expect(await readWritten()).toEqual(written);
    },
  );

  it('answers the key of a reversal again, whatever was done to its original since', async () => {
    const entry = await postEntry();
    const api = correctionsApi(app.api, corrector);
    const key = randomUUID();
    const body = reversalOf(entry, await storeFile());
    const first = await api.reverse(entry.id, body, key);
    const attached = await api.attach(entry.id, {
      version: entry.version + 1,
      reason: 'Bổ sung hợp đồng',
      files: [evidenceOf(await storeFile())],
    });
    expect(attached.status).toBe(200);
    const written = await readWritten();

    const second = await api.reverse(entry.id, body, key);

    expect([second.status, second.data]).toEqual([first.status, first.data]);
    expect(await readWritten()).toEqual(written);
  });

  it.each<TCorrection>(['amend', 'cancel', 'reverse'])(
    'tells who made it when another person sends the same "%s" (MSG-CHUNG-02)',
    async (route) => {
      const entry = await postEntry();
      const body = await fillIn(route, entry);
      const second = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, [AmendPosted]);
      await correctionsApi(app.api, corrector)[route](entry.id, body);
      const written = await readWritten();

      const theirs = await correctionsApi(app.api, second)[route](entry.id, body);

      expect(theirs.status).toBe(409);
      expect(mentionsSchema.parse(theirs.body)).toMatchObject(
        await readChangeByOther(app, entry.id, CompanyRole.CHIEF_ACCOUNTANT),
      );
      expect(await readWritten()).toEqual(written);
    },
  );

  it.each<Exclude<TCorrection, 'reverse'>>(['amend', 'cancel'])(
    'answers "%s" of a reversal as the first time (UC 4.5, 1d)',
    async (route) => {
      const lines = paymentLines(books).map((line) => ({ ...line, pairNo: 1 }));
      const original = await postEntry(lines, { inputMode: EJournalEntryInputMode.Pair });
      const api = correctionsApi(app.api, corrector);
      const made = await api.reverse(original.id, reversalOf(original, await storeFile()));
      const { entry: reversal } = reversedSchema.parse(made.data);
      const { version } = reversal;
      const body = {
        amend: { version, reason: 'Ghi rõ', entry: sentBack(reversal, { description: 'Đảo UNC' }) },
        cancel: { version, reason: 'Đảo nhầm' },
      }[route];

      const first = await api[route](reversal.id, body);
      const written = await readWritten();
      const second = await api[route](reversal.id, body);

      expect(first.status).toBe(200);
      expect([second.status, second.data]).toEqual([first.status, first.data]);
      expect(await readWritten()).toEqual(written);
    },
  );

  it('does not answer with a reversal cancelled since, though its key is sent again', async () => {
    const entry = await postEntry();
    const api = correctionsApi(app.api, corrector);
    const body = reversalOf(entry, await storeFile());
    const key = randomUUID();
    const made = reversedSchema.parse((await api.reverse(entry.id, body, key)).data).entry;
    const { version } = made;
    expect((await api.cancel(made.id, { version, reason: 'Đảo nhầm' })).status).toBe(200);

    const again = await api.reverse(entry.id, body, key);

    expect(again.status).toBe(409);
    expect(mentionsSchema.parse(again.body)).toMatchObject(await readChangeByCaller(app, entry.id));
  });
});
