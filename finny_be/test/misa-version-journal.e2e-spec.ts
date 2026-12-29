import {
  EApiErrorCode,
  EBooksVersion,
  EJournalEntryKind,
  EJournalEntryStatus,
  EMisaEntryLabel,
  EMisaEntryState,
  EPermissionAction,
  IGeneralJournalQuery,
  IJournalEntry,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { createEmployee } from './support/actors';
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
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { generalJournalLineSchema, generalJournalMetaSchema } from './support/journal-read-schemas';
import { savedJournalEntrySchema } from './support/journal-schemas';
import {
  editOf,
  misaEntryDetailSchema,
  misaVersionApi,
  originalApi,
  readOf,
} from './support/misa-version';

const { View, Create, Post, AmendPosted } = EPermissionAction;
const { Edited, LeftOpen, OriginalChanged, NeedsReexport } = EMisaEntryLabel;
const { Open, Closed } = EMisaEntryState;
const { Misa, Original } = EBooksVersion;

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(generalJournalLineSchema),
  meta: generalJournalMetaSchema,
});

/** FIN-13 UC 4.18 bước 1: "Sổ Nhật ký chung" of the MISA version, beside that of the original. */
describe('General journal of the MISA version (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let chief: IClerk;

  const post = async (
    lines: IJournalEntryLineInput[],
    over: object = {},
  ): Promise<IJournalEntry> => {
    const reply = await journalApi(app.api, chief).create({
      ...entryOf(books, lines, over),
      post: true,
    });
    expect(reply.status).toBe(201);
    return savedJournalEntrySchema.parse(reply.data).entry;
  };

  const ask = (query: IGeneralJournalQuery, clerk: IClerk = chief) => {
    const words = new URLSearchParams(
      Object.entries({ periodId: books.january.id, ...query }).map(([key, value]) => [
        key,
        String(value),
      ]),
    );
    return app.api.get(`/general-journal?${words.toString()}`, {
      token: clerk.token,
      companyId: clerk.companyId,
    });
  };

  const readPage = async (query: IGeneralJournalQuery, clerk: IClerk = chief) => {
    const reply = await ask(query, clerk);
    expect(reply.status).toBe(200);
    return pageSchema.parse(reply.body);
  };

  /** The entries of a page with how each stands, in the order of the page. */
  const standingsOf = ({ data }: z.infer<typeof pageSchema>) =>
    [...new Map(data.map(({ entryId, misa }) => [entryId, misa])).entries()].map(
      ([entryId, misa]) => [entryId, misa?.state, misa?.labels],
    );

  const readDetail = async (id: string) =>
    misaEntryDetailSchema.parse((await misaVersionApi(app, chief).read(id)).data);

  const edit = async (id: string, over: Parameters<typeof editOf>[1]): Promise<void> => {
    const reply = await misaVersionApi(app, chief).edit(id, editOf(await readDetail(id), over));
    expect(reply.status).toBe(200);
  };

  const markRow = (id: string, data: { isClosed?: boolean; isLeftOpen?: boolean }) =>
    app.prisma.misaVersionEntry.create({
      data: {
        journalEntryId: id,
        companyId: books.company.id,
        originalChanges: 0,
        ...data,
        ...(data.isClosed === true ? { closedById: chief.userId, closedAt: new Date() } : {}),
      },
    });

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Post,
      AmendPosted,
    ]);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('shows what each entry holds there, and leaves the original books as they are', async () => {
    const consulting = await post(consultingLines(books));
    const payment = await post(paymentLines(books));
    const before = await readPage({});
    await edit(consulting.id, {
      postingDate: '2027-01-20',
      documentNumber: 'HD-77',
      description: 'Theo MISA',
      lines: [
        lineOf(books.accounts.expense, { debit: 40_000_000 }),
        lineOf(
          books.accounts.payable,
          { credit: 40_000_000 },
          { partnerId: books.partners.minhAn.id },
        ),
      ],
    });

    const misa = await readPage({ version: Misa });

    // The entry has moved behind the other one with its new day.
    expect(misa.data.map(({ entryId, lineNo }) => [entryId, lineNo])).toEqual([
      [payment.id, 1],
      [payment.id, 2],
      [consulting.id, 1],
      [consulting.id, 2],
    ]);
    expect(misa.data[2]).toMatchObject({
      entryNumber: 'BT-2027-00001',
      postingDate: '2027-01-20',
      documentNumber: 'HD-77',
      description: 'Theo MISA',
      debit: 40_000_000,
      contraAccountText: '331',
      misa: { state: Open, labels: [Edited] },
    });
    expect(misa.data[0]?.misa).toEqual({ state: Open, labels: [] });
    expect(misa.meta).toMatchObject({
      total: 4,
      totalDebit: 60_000_000,
      totalCredit: 60_000_000,
    });
    expect(await readPage({})).toEqual(before);
    expect(await readPage({ version: Original })).toEqual(before);
    expect(before.data.every((line) => line.misa === null)).toBe(true);
  });

  it('filters by state and by label, and only there', async () => {
    const closed = await post(consultingLines(books));
    const left = await post(paymentLines(books));
    const edited = await post(consultingLines(books));
    const changed = await post(paymentLines(books));
    await markRow(closed.id, { isClosed: true });
    await markRow(left.id, { isLeftOpen: true });
    await edit(edited.id, { description: 'Theo MISA' });
    await edit(changed.id, { description: 'Theo MISA' });
    await originalApi(app, chief).cancel(changed.id);
    await app.prisma.journalEntry.update({
      where: { id: closed.id },
      data: { needsMisaReexport: true },
    });

    const all = await readPage({ version: Misa });
    expect(standingsOf(all)).toEqual([
      [closed.id, Closed, [NeedsReexport]],
      [left.id, Open, [LeftOpen]],
      [edited.id, Open, [Edited]],
      [changed.id, Open, [Edited, OriginalChanged]],
    ]);
    const idsOf = async (query: IGeneralJournalQuery) =>
      standingsOf(await readPage({ version: Misa, ...query })).map(([id]) => id);
    expect(await idsOf({ misaState: Closed })).toEqual([closed.id]);
    expect(await idsOf({ misaState: Open })).toEqual([left.id, edited.id, changed.id]);
    expect(await idsOf({ misaLabel: Edited })).toEqual([edited.id, changed.id]);
    expect(await idsOf({ misaLabel: LeftOpen })).toEqual([left.id]);
    expect(await idsOf({ misaLabel: OriginalChanged })).toEqual([changed.id]);
    expect(await idsOf({ misaLabel: NeedsReexport })).toEqual([closed.id]);
    expect(await idsOf({ misaState: Closed, misaLabel: Edited })).toEqual([]);

    for (const query of [{ misaState: Closed }, { version: Original, misaLabel: Edited }]) {
      const refused = await ask(query);
      expect([refused.status, refused.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    }
  });

  it('tells how each entry stands as its own page does, once the originals have changed', async () => {
    const original = originalApi(app, chief);
    const closed = await post(consultingLines(books));
    const reopened = await post(consultingLines(books));
    const edited = await post(paymentLines(books));
    const behind = await post(paymentLines(books));
    const reversed = await post(consultingLines(books));
    await markRow(closed.id, { isClosed: true });
    await markRow(reopened.id, { isClosed: true });
    await markRow(reversed.id, { isClosed: true });
    await edit(edited.id, { description: 'Theo MISA' });
    await edit(behind.id, { description: 'Theo MISA' });
    await original.amend(reopened.id, { description: 'Tư vấn, sửa lại' });
    await original.amend(behind.id, { description: 'Trả tiền, sửa lại' });
    const basis = await storeEvidence(app, books.company.id, chief.userId);
    await original.reverse(reversed.id, basis.id);
    const reversal = await app.prisma.journalEntry.findFirstOrThrow({
      where: { reversesEntryId: reversed.id },
    });

    const january = standingsOf(await readPage({ version: Misa }));
    const february = standingsOf(await readPage({ version: Misa, periodId: books.february.id }));

    expect(january).toEqual([
      [closed.id, Closed, []],
      [reopened.id, Open, []],
      [edited.id, Open, [Edited]],
      [behind.id, Open, [Edited, OriginalChanged]],
      [reversed.id, Closed, []],
    ]);
    expect(february).toEqual([[reversal.id, Open, []]]);
    for (const [id, state, labels] of [...january, ...february]) {
      expect((await readDetail(String(id))).standing).toEqual({ state, labels });
    }
    const idsOf = async (query: IGeneralJournalQuery) =>
      standingsOf(await readPage({ version: Misa, ...query })).map(([id]) => id);
    expect(await idsOf({ misaState: Closed })).toEqual([closed.id, reversed.id]);
    expect(await idsOf({ misaLabel: OriginalChanged })).toEqual([behind.id]);
    expect(await idsOf({ status: EJournalEntryStatus.Reversed })).toEqual([reversed.id]);
  });

  it('pages over the lines of both tables, in the order of the books', async () => {
    const first = await post(paymentLines(books));
    const long = await post(consultingLines(books));
    const last = await post(paymentLines(books));
    await edit(long.id, {
      lines: [
        ...Array.from({ length: 51 }, () => lineOf(books.accounts.expense, { debit: 1_000 })),
        lineOf(
          books.accounts.payable,
          { credit: 51_000 },
          { partnerId: books.partners.songHong.id },
        ),
      ],
    });

    const [one, two] = [
      await readPage({ version: Misa }),
      await readPage({ version: Misa, page: 2 }),
    ];

    const rowsOf = ({ data }: typeof one) => data.map(({ entryId, lineNo }) => [entryId, lineNo]);
    const linesOf = (id: string, count: number) =>
      Array.from({ length: count }, (_, index) => [id, index + 1]);
    expect([...rowsOf(one), ...rowsOf(two)]).toEqual([
      ...linesOf(first.id, 2),
      ...linesOf(long.id, 52),
      ...linesOf(last.id, 2),
    ]);
    expect(one.data).toHaveLength(50);
    expect(two.meta).toMatchObject({ page: 2, total: 56, totalDebit: 40_051_000 });
  });

  it('holds a cancelled entry only while the edit made there is kept', async () => {
    const plain = await post(consultingLines(books));
    const edited = await post(paymentLines(books));
    await edit(edited.id, { description: 'Theo MISA' });
    await originalApi(app, chief).cancel(plain.id);
    await originalApi(app, chief).cancel(edited.id);

    const misa = await readPage({ version: Misa });
    const original = await readPage({});

    expect(standingsOf(misa)).toEqual([[edited.id, Open, [Edited, OriginalChanged]]]);
    expect(misa.meta.companyHasEntries).toBe(true);
    // Neither posted nor reversed any more: the filter by status finds neither.
    const posted = await readPage({ version: Misa, status: EJournalEntryStatus.Posted });
    expect(posted.data).toEqual([]);
    expect(original.data).toEqual([]);
    expect(original.meta.companyHasEntries).toBe(false);

    // Once it is let go, the MISA version holds nothing either.
    const api = misaVersionApi(app, chief);
    const taken = await api.takeOriginal(edited.id, readOf(await readDetail(edited.id)));
    expect(taken.status).toBe(200);
    const empty = await readPage({ version: Misa });
    expect(empty.data).toEqual([]);
    expect(empty.meta.companyHasEntries).toBe(false);
  });

  it('searches, filters and marks a missing file by the content held there', async () => {
    const entry = await post(consultingLines(books));
    await post(paymentLines(books));
    const file = await storeEvidence(app, books.company.id, chief.userId);
    const type = await app.prisma.voucherType.create({
      data: { code: `${OWN}-HD`, name: 'Hóa đơn', retention: 'TEN_YEARS' },
    });
    await createEmployee(app, chief.userId, books.company.id);
    const employee = await app.prisma.employee.findFirstOrThrow({
      where: { userId: chief.userId },
    });
    await edit(entry.id, {
      documentTypeId: type.id,
      documentNumber: 'HD-77',
      description: 'Chi phí nghiên cứu',
      lines: [
        lineOf(books.accounts.vat, { debit: 5_000_000 }, { employeeId: employee.id }),
        lineOf(
          books.accounts.payable,
          { credit: 5_000_000 },
          { partnerId: books.partners.minhAn.id },
        ),
      ],
      attachments: [{ storedFileId: file.id, purpose: 'EVIDENCE', fileCategory: null, note: null }],
    });
    const linesOf = async (query: IGeneralJournalQuery) =>
      (await readPage({ version: Misa, ...query })).data
        .filter(({ entryId }) => entryId === entry.id)
        .map(({ lineNo }) => lineNo);

    expect(await linesOf({ q: 'hd-77' })).toEqual([1, 2]);
    expect(await linesOf({ q: 'nghien cuu' })).toEqual([1, 2]);
    expect(await linesOf({ q: 'tư vấn' })).toEqual([]);
    expect(await linesOf({ q: entry.entryNumber ?? '' })).toEqual([1, 2]);
    expect(await linesOf({ accountId: books.accounts.vat.id })).toEqual([1]);
    expect(await linesOf({ accountId: books.accounts.expense.id })).toEqual([]);
    expect(await linesOf({ partnerId: books.partners.minhAn.id })).toEqual([2]);
    expect(await linesOf({ partnerId: books.partners.songHong.id })).toEqual([]);
    expect(await linesOf({ documentTypeId: type.id })).toEqual([1, 2]);
    expect(await linesOf({ documentTypeId: books.voucherType.id })).toEqual([]);
    expect(await linesOf({ employeeId: employee.id })).toEqual([1]);
    // Its kind and its author are those of the original.
    expect(await linesOf({ kind: EJournalEntryKind.Normal, createdById: chief.userId })).toEqual([
      1, 2,
    ]);
    expect(await linesOf({ createdById: books.accountant.userId })).toEqual([]);
    expect(await linesOf({ missingAttachment: true })).toEqual([]);
    // Two lines of the payment, which has no file in either version.
    expect((await readPage({ version: Misa, missingAttachment: true })).meta.total).toBe(2);
    expect((await readPage({ missingAttachment: true })).meta.total).toBe(5);
  });

  it('adds up the pay of an entry edited there for whoever may not see it (QT-59 d)', async () => {
    const salaries = await app.prisma.account.create({
      data: {
        code: '334',
        name: 'Phải trả người lao động',
        level: 1,
        type: 'LIABILITY',
        balanceNature: 'CREDIT',
      },
    });
    const entry = await post(consultingLines(books));
    await edit(entry.id, {
      lines: [
        lineOf(books.accounts.expense, { debit: 50_000_000 }),
        lineOf(salaries, { credit: 30_000_000 }, { description: 'Lương anh An' }),
        lineOf(salaries, { credit: 20_000_000 }, { description: 'Lương chị Bình' }),
      ],
    });
    const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

    const masked = await readPage({ version: Misa }, viewer);

    expect(
      masked.data.map(({ account, credit, description, payrollMasked }) => [
        account.code,
        credit,
        description,
        payrollMasked,
      ]),
    ).toEqual([
      ['6427', 0, 'Chi phí tư vấn tháng 1', false],
      ['334', 50_000_000, null, true],
    ]);
    expect((await readPage({ version: Misa })).meta.total).toBe(3);
  });
});
