import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EDocumentNumberSource,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EPermissionAction,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalNotice,
} from '@finny/shared';
import { CompanyRole, Partner, Prisma } from '@prisma/client';
import { toDateColumn } from '../src/database/date-column';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  addSupplier,
  dropJournalCatalogues,
  entryOf,
  IClerk,
  IJournalBooks,
  IJournalCatalogues,
  journalApi,
  lineOf,
  openJournalBooks,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import {
  correctionsApi,
  reversalOf,
  reversedSchema,
  sentBack,
  sentLineOf,
} from './support/journal-corrections';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  journalEntryPreviewSchema,
  postedJournalEntrySchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { runInOrder } from './support/overlap';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { DocumentNumberDuplicate } = EJournalIssueCode;
const { DocumentNumberRepeated, DocumentNumberReassigned } = EJournalNoticeCode;

/** The number a supplier printed on its invoice. */
const INVOICE_NUMBER = '00000125';

/**
 * FIN-13 QT-09 c, Bảng 3.4, and UC 4.4 5b: a document number typed on two entries made by hand, of
 * one voucher type and one numbering cycle. Entries of different partners both have it, and whoever
 * posts the second is told; no index of the database can tell them apart.
 */
describe('Journal entries: a document number typed twice (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  let g3: ReturnType<typeof correctionsApi>;
  let anBinh: Partner;

  /** A bill of each partner; of none, one paid from the bank, where no line names a partner. */
  const billOf = (...partners: Partner[]): IJournalEntryLineInput[] => [
    lineOf(books.accounts.expense, { debit: 1_000_000 * Math.max(partners.length, 1) }),
    ...(partners.length === 0
      ? [lineOf(books.accounts.bank, { credit: 1_000_000 }, { fundSourceId: books.vietcombankId })]
      : partners.map(({ id }) =>
          lineOf(books.accounts.payable, { credit: 1_000_000 }, { partnerId: id }),
        )),
  ];

  const typedOn = (
    partners: Partner[],
    over: Partial<IJournalEntryInput> = {},
  ): IJournalEntryInput =>
    entryOf(books, billOf(...partners), {
      documentNumberSource: EDocumentNumberSource.Manual,
      documentNumber: INVOICE_NUMBER,
      ...over,
    });

  /** "Lưu và ghi sổ". */
  const send = async (input: IJournalEntryInput, key: string = randomUUID()) => {
    const reply = await api.create({ ...input, post: true }, key);
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data);
  };

  const post = async (
    partners: Partner[],
    over: Partial<IJournalEntryInput> = {},
  ): Promise<IJournalEntry> => {
    const { entry, postResult } = await send(typedOn(partners, over));
    expect(postResult).toEqual({ posted: true, code: null, issues: [] });
    return entry;
  };

  const bySystem = { documentNumberSource: EDocumentNumberSource.System, documentNumber: null };

  const toldOf = (notices: IJournalNotice[]) =>
    notices.filter(({ code }) => code === DocumentNumberRepeated);

  const noticeOf = ({ entryNumber }: IJournalEntry) => ({
    code: DocumentNumberRepeated,
    params: { documentNumber: INVOICE_NUMBER, entryNumber, cycleKey: '2027' },
  });

  const refusal = {
    code: DocumentNumberDuplicate,
    severity: EJournalIssueSeverity.Error,
    field: 'documentNumber',
    params: { cycleKey: '2027' },
  };

  /** The posting refused for the number alone, the draft kept. */
  const blocked = {
    entry: { status: EJournalEntryStatus.Draft, entryNumber: null },
    notices: [],
    postResult: {
      posted: false,
      code: EApiErrorCode.JournalEntryPostBlocked,
      issues: [refusal],
    },
  };

  const read = async (id: string) => journalEntryDetailSchema.parse((await api.read(id)).data);

  const cancel = ({ id, version }: IJournalEntry) =>
    g3.cancel(id, { version, reason: 'Lập nhầm bút toán' });

  const reverse = async (entry: IJournalEntry): Promise<IJournalEntry> => {
    const basis = await storeEvidence(app, books.company.id, clerk.userId);
    const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id));
    expect(reply.status).toBe(201);
    return reversedSchema.parse(reply.data).entry;
  };

  /** "Lưu" of "Sửa bút toán": the bill put on `partner`, or only its words changed. */
  const amend = async (entry: IJournalEntry, partner: Partner | null) => {
    const now = await read(entry.id);
    const lines = now.lines.map((line) => {
      const sent = sentLineOf(line);
      return sent.partnerId === null || partner === null
        ? sent
        : { ...sent, partnerId: partner.id };
    });
    return g3.amend(entry.id, {
      version: now.version,
      reason: 'Sửa theo hóa đơn',
      entry: sentBack(now, { lines, description: `${now.description ?? ''}.` }),
    });
  };

  /**
   * The books of the company, which every write in them waits for. The first posting of a company
   * adds their row: there is nothing to hold before it.
   */
  const takeBooks = (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${books.company.id} FOR UPDATE`;

  const merge = (merged: Partner, kept: Partner) =>
    app.prisma.partner.update({
      where: { id: merged.id },
      data: { status: 'MERGED', mergedIntoId: kept.id },
    });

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
    g3 = correctionsApi(app.api, clerk);
    anBinh = await addSupplier(app, clerk, 'DT00130', 'Công ty An Bình');
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('on entries of different partners', () => {
    it('is posted on both, and the second posting tells of the first', async () => {
      const { minhAn, songHong } = books.partners;
      const first = await post([minhAn]);

      const preview = await api.validate(typedOn([songHong]));
      const second = await send(typedOn([songHong]));

      expect(journalEntryPreviewSchema.parse(preview.data).issues).toEqual([]);
      expect(second.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(second.entry).toMatchObject({
        documentNumber: INVOICE_NUMBER,
        documentNumberSource: EDocumentNumberSource.Manual,
      });
      expect(toldOf(second.notices)).toEqual([noticeOf(first)]);
    });

    it('is told by "Ghi sổ" of a draft too', async () => {
      const first = await post([books.partners.minhAn]);
      const reply = await api.create(typedOn([anBinh]));
      const draft = savedJournalEntrySchema.parse(reply.data);

      const posted = await api.post(draft.entry.id, draft.entry.version);

      expect(draft.issues).toEqual([]);
      expect(posted.status).toBe(200);
      expect(toldOf(postedJournalEntrySchema.parse(posted.data).notices)).toEqual([
        noticeOf(first),
      ]);
    });

    it('is told of the last entry posted with it, and the same when the save is sent again', async () => {
      const { minhAn, songHong } = books.partners;
      await post([minhAn]);
      const last = await post([songHong]);
      const key = randomUUID();

      const first = await send(typedOn([anBinh]), key);
      await post([await addSupplier(app, clerk, 'DT00131', 'Công ty Đại Phát')]);
      const again = await send(typedOn([anBinh]), key);

      expect(toldOf(first.notices)).toEqual([noticeOf(last)]);
      expect(again).toEqual(first);
    });

    it('says nothing of an entry cancelled or turned around since', async () => {
      const { minhAn, songHong } = books.partners;
      expect((await cancel(await post([minhAn]))).status).toBe(200);
      await reverse(await post([songHong]));

      const { postResult, notices } = await send(typedOn([anBinh]));

      expect(postResult).toMatchObject({ posted: true });
      expect(toldOf(notices)).toEqual([]);
    });
  });

  it.each<[string, () => Partner[], () => Partner[]]>([
    [
      'they share one of their partners',
      () => [books.partners.minhAn, anBinh],
      () => [books.partners.songHong, anBinh],
    ],
    ['the one in the books names no partner', () => [], () => [anBinh]],
    ['the one posted names no partner', () => [anBinh], () => []],
    ['neither names a partner', () => [], () => []],
  ])('is refused when %s', async (_name, held, asked) => {
    await post(held());

    const preview = await api.validate(typedOn(asked()));
    const second = await send(typedOn(asked()));

    expect(journalEntryPreviewSchema.parse(preview.data).issues).toContainEqual({
      ...refusal,
      severity: EJournalIssueSeverity.Warning,
    });
    expect(second).toMatchObject(blocked);
  });

  it('is refused behind another entry of a partner of its own', async () => {
    await post([anBinh]);
    await post([books.partners.minhAn]);

    expect(await send(typedOn([anBinh]))).toMatchObject(blocked);
  });

  it('is never one the system gave, whatever the partner and even once that one is cancelled', async () => {
    const given = await post([books.partners.minhAn], bySystem);
    const typed = typedOn([anBinh], { documentNumber: given.documentNumber });

    expect(given.documentNumber).toBe('PKT-2027-00001');
    expect(await send(typed)).toMatchObject(blocked);
    expect((await cancel(given)).status).toBe(200);
    expect(await send(typed)).toMatchObject(blocked);
  });

  it('counts a partner merged since as the partner kept', async () => {
    const { minhAn, songHong } = books.partners;
    await post([minhAn]);
    await merge(minhAn, songHong);

    expect(await send(typedOn([songHong]))).toMatchObject(blocked);
    expect(await send(typedOn([anBinh]))).toMatchObject({ postResult: { posted: true } });
  });

  it('is posted once when two entries of one partner are sent at the same time', async () => {
    const press = () => send(typedOn([anBinh]));
    await post([books.partners.minhAn], bySystem);

    const [first, second] = await runInOrder(app, takeBooks, press, press);

    expect(first.postResult).toEqual({ posted: true, code: null, issues: [] });
    expect(second).toMatchObject(blocked);
  });

  describe('when an entry in the books is corrected', () => {
    it('keeps the entry from the partners of the other one, and from having none', async () => {
      const { minhAn, songHong } = books.partners;
      await post([minhAn]);
      const second = await post([songHong]);

      const refused = await amend(second, minhAn);
      const now = await read(second.id);
      const unnamed = await g3.amend(second.id, {
        version: now.version,
        reason: 'Sửa theo hóa đơn',
        entry: sentBack(now, {
          lines: billOf().map((line, index) => ({ ...line, id: now.lines[index]?.id })),
        }),
      });

      for (const reply of [refused, unnamed]) {
        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
        expect(issuesRefusalSchema.parse(reply.body).details).toEqual([refusal]);
      }
      expect((await amend(second, anBinh)).status).toBe(200);
      expect((await amend(second, null)).status).toBe(200);
    });

    it('leaves the partner it is moved to one entry, when that one is posted meanwhile', async () => {
      const held = await post([books.partners.minhAn]);
      const move = () => amend(held, anBinh);
      const press = () => send(typedOn([anBinh]));

      const [moved, late] = await runInOrder(app, takeBooks, move, press);

      expect(moved.status).toBe(200);
      expect(late).toMatchObject(blocked);

      expect((await amend(held, books.partners.minhAn)).status).toBe(200);
      const [posted, refused] = await runInOrder(app, takeBooks, press, move);

      expect(posted.postResult).toEqual({ posted: true, code: null, issues: [] });
      expect(toldOf(posted.notices)).toEqual([noticeOf(held)]);
      expect(refused.status).toBe(422);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual([refusal]);
    });

    it('lets both be amended after their partners are merged into one', async () => {
      const { minhAn, songHong } = books.partners;
      const first = await post([minhAn]);
      const second = await post([songHong]);
      await merge(minhAn, songHong);

      expect((await amend(first, null)).status).toBe(200);
      expect((await amend(second, null)).status).toBe(200);
      expect((await amend(second, anBinh)).status).toBe(200);
      // Apart now: back on the partner kept, it would have the number beside the first again.
      expect((await amend(second, songHong)).status).toBe(422);
    });

    it('gives a reversed entry back beside one of another partner', async () => {
      const original = await post([books.partners.minhAn]);
      const reversal = await reverse(original);
      await post([anBinh]);

      expect((await cancel(reversal)).status).toBe(200);
      expect(await read(original.id)).toMatchObject({
        status: EJournalEntryStatus.Posted,
        documentNumber: INVOICE_NUMBER,
      });
    });
  });

  it('is passed over by the system, typed on a day before the numbering started (5c, D-05)', async () => {
    await app.prisma.numberingRule.create({
      data: {
        companyId: books.company.id,
        voucherTypeId: books.voucherType.id,
        prefix: 'PC',
        pattern: '{PREFIX}-{YYYY}-{SEQ}',
        seqLength: 5,
        resetCycle: 'YEARLY',
        effectiveFrom: toDateColumn('2027-02-01'),
      },
    });
    await post([books.partners.minhAn], { documentNumber: 'PC-2027-00001' });
    await post([books.partners.songHong], { documentNumber: 'PC-2027-00002' });
    await post([books.partners.songHong], { documentNumber: 'PC-2027-00004' });
    const february = { postingDate: '2027-02-10', documentDate: '2027-02-10', ...bySystem };

    const { entry, notices } = await send(
      typedOn([anBinh], { ...february, expectedDocumentNumber: 'PC-2027-00001' }),
    );

    expect(entry.documentNumber).toBe('PC-2027-00003');
    expect(notices).toContainEqual({
      code: DocumentNumberReassigned,
      params: { expectedNumber: 'PC-2027-00001', assignedNumber: 'PC-2027-00003' },
    });
    expect(await post([anBinh], february)).toMatchObject({ documentNumber: 'PC-2027-00005' });
  });
});
