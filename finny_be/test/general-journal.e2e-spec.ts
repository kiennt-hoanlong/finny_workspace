import { randomUUID } from 'node:crypto';
import { EApiErrorCode, EJournalEntryStatus, EPermissionAction } from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { calendarDateOf } from '../src/common/rules/calendar';
import { fromDateColumn } from '../src/database/date-column';
import { pickCurrentPeriodId } from '../src/modules/journal/accounting-overview.rules';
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
  paymentLines,
  registerClerk,
  storeEvidence,
} from './support/journal-books';
import { generalJournalLineSchema, generalJournalMetaSchema } from './support/journal-read-schemas';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { originalApi } from './support/misa-version';

const { View, Create, Post, AmendPosted } = EPermissionAction;

const pageSchema = z.strictObject({
  success: z.literal(true),
  data: z.array(generalJournalLineSchema),
  meta: generalJournalMetaSchema,
});

/**
 * FIN-13 route 4.1, "Sổ Nhật ký chung" (UC 4.7): the lines of the entries in the books in the order
 * of QT-38, their totals over every page, the filters of the page and the pay hidden from whoever
 * may not see it (QT-59 d).
 */
describe('General journal (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;

  const read = async (clerk: IClerk, query = '') => {
    const reply = await app.api.get(`/general-journal${query}`, {
      token: clerk.token,
      companyId: clerk.companyId,
    });
    return reply;
  };

  const readPage = async (query = '', clerk: IClerk = books.accountant) => {
    const reply = await read(clerk, query);
    expect(reply.status).toBe(200);
    return pageSchema.parse(reply.body);
  };

  /** Posts an entry through "Lưu và ghi sổ" and gives its id. */
  const post = async (body: object): Promise<string> => {
    const reply = await journalApi(app.api, books.accountant).create({ ...body, post: true });
    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.entry.status).toBe(EJournalEntryStatus.Posted);
    return saved.entry.id;
  };

  /** P1-S1 on 12/01, then P1-S2 on 15/01 with a description of its own. */
  const postBoth = async (): Promise<[string, string]> => [
    await post(entryOf(books, consultingLines(books))),
    await post(
      entryOf(books, paymentLines(books), {
        postingDate: '2027-01-15',
        documentDate: '2027-01-15',
        description: 'Trả tiền Minh An',
      }),
    ),
  ];

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('lists the lines of the period in the order of QT-38, with the totals of the whole range', async () => {
    const [consulting, payment] = await postBoth();
    // A draft is not in the books.
    const draft = await journalApi(app.api, books.accountant).create(
      entryOf(books, consultingLines(books)),
    );
    expect(draft.status).toBe(201);

    const page = await readPage(`?periodId=${books.january.id}`);

    expect(page.data.map(({ entryId, lineNo }) => [entryId, lineNo])).toEqual([
      [consulting, 1],
      [consulting, 2],
      [consulting, 3],
      [payment, 1],
      [payment, 2],
    ]);
    expect(page.data[0]).toMatchObject({
      entryNumber: 'BT-2027-00001',
      documentNumber: 'PKT-2027-00001',
      postingDate: '2027-01-12',
      description: 'Chi phí tư vấn tháng 1',
      account: { code: '6427' },
      contraAccountText: '331',
      debit: 30_000_000,
      credit: 0,
      missingAttachment: true,
      needsMisaReexport: false,
      payrollMasked: false,
    });
    expect(page.data[4]).toMatchObject({
      entryNumber: 'BT-2027-00002',
      description: 'Trả tiền Minh An',
      account: { code: '112' },
      credit: 20_000_000,
    });
    expect(page.meta).toEqual({
      page: 1,
      limit: 50,
      total: 5,
      totalPages: 1,
      range: { from: '2027-01-01', to: '2027-01-31' },
      totalDebit: 53_000_000,
      totalCredit: 53_000_000,
      includesHiddenPay: false,
      needsMisaReexportCount: 0,
      companyHasEntries: true,
      // Exporting to MISA is a cell of FIN-02 the accountant does not hold.
      canExportMisa: false,
    });
  });

  it('opens on the period of the "Kế toán" page when no range is asked for', async () => {
    const periods = [books.january, books.february].map(({ id, startDate, endDate }) => ({
      id,
      fiscalYear: 2027,
      startDate: fromDateColumn(startDate),
      endDate: fromDateColumn(endDate),
      isLocked: false,
    }));
    const current = pickCurrentPeriodId(periods, calendarDateOf(new Date()));
    const expected =
      current === books.january.id
        ? { from: '2027-01-01', to: '2027-01-31' }
        : { from: '2027-02-01', to: '2027-02-28' };

    const page = await readPage();

    expect(page.meta.range).toEqual(expected);
    expect(page.meta.companyHasEntries).toBe(false);
    expect(page.data).toEqual([]);
  });

  it('takes a range of days, and refuses half a range, a range backwards or a period too', async () => {
    const [, payment] = await postBoth();

    const page = await readPage('?from=2027-01-13&to=2027-01-31');

    expect(page.data.map(({ entryId }) => entryId)).toEqual([payment, payment]);
    expect(page.meta).toMatchObject({ total: 2, totalDebit: 20_000_000, totalCredit: 20_000_000 });
    expect(page.meta.range).toEqual({ from: '2027-01-13', to: '2027-01-31' });

    for (const query of [
      '?from=2027-01-01',
      '?to=2027-01-31',
      '?from=2027-02-01&to=2027-01-31',
      `?periodId=${books.january.id}&from=2027-01-01&to=2027-01-31`,
      `?periodId=${randomUUID()}`,
      '?from=2027-1-1&to=2027-01-31',
      '?status=DRAFT',
    ]) {
      const refused = await read(books.accountant, query);
      expect([query, refused.status, refused.code]).toEqual([
        query,
        400,
        EApiErrorCode.ValidationFailed,
      ]);
    }
  });

  it('finds an entry by its numbers or its description, marks and case aside', async () => {
    const [consulting, payment] = await postBoth();

    const byDocument = await readPage(`?periodId=${books.january.id}&q=pkt-2027-00002`);
    const byEntry = await readPage(`?periodId=${books.january.id}&q=BT-2027-00001`);
    const byDescription = await readPage(
      `?periodId=${books.january.id}&q=${encodeURIComponent('TU VAN')}`,
    );
    const byNothing = await readPage(`?periodId=${books.january.id}&q=${encodeURIComponent('%')}`);

    expect(new Set(byDocument.data.map(({ entryId }) => entryId))).toEqual(new Set([payment]));
    expect(new Set(byEntry.data.map(({ entryId }) => entryId))).toEqual(new Set([consulting]));
    expect(new Set(byDescription.data.map(({ entryId }) => entryId))).toEqual(
      new Set([consulting]),
    );
    // `%` is a character to find, not a wildcard.
    expect(byNothing.meta.total).toBe(0);
  });

  it('keeps the lines of an account or a partner, and the entries a file is missing from', async () => {
    const [consulting, payment] = await postBoth();
    const january = `?periodId=${books.january.id}`;

    const onPayable = await readPage(`${january}&accountId=${books.accounts.payable.id}`);
    const ofMinhAn = await readPage(`${january}&partnerId=${books.partners.minhAn.id}`);
    const missing = await readPage(`${january}&missingAttachment=true`);
    const unfiltered = await readPage(`${january}&missingAttachment=false`);

    expect(onPayable.data.map(({ entryId, lineNo }) => [entryId, lineNo])).toEqual([
      [consulting, 3],
      [payment, 1],
    ]);
    expect(onPayable.meta).toMatchObject({ totalDebit: 20_000_000, totalCredit: 33_000_000 });
    expect(ofMinhAn.data.map(({ entryId, lineNo }) => [entryId, lineNo])).toEqual([[payment, 1]]);
    expect(missing.meta.total).toBe(5);
    // `false` asks for nothing: the contract has no filter on the entries that have their files.
    expect(unfiltered.meta.total).toBe(5);
  });

  it('counts an account for those below it and a partner for those merged into it, as the ledgers do (UC 4.7 bước 8)', async () => {
    const [consulting, payment] = await postBoth();
    const { minhAn, songHong } = books.partners;
    const money = await app.prisma.account.create({
      data: { code: '11', name: 'Tiền', level: 1, type: 'ASSET', balanceNature: 'DEBIT' },
    });
    await app.prisma.account.update({
      where: { id: books.accounts.bank.id },
      data: { parentId: money.id, level: 2 },
    });
    await app.prisma.partner.update({
      where: { id: minhAn.id },
      data: { status: 'MERGED', mergedIntoId: songHong.id },
    });
    const linesOf = async (filter: string) =>
      (await readPage(`?periodId=${books.january.id}&${filter}`)).data.map(
        ({ entryId, lineNo }) => [entryId, lineNo],
      );

    expect(await linesOf(`accountId=${money.id}`)).toEqual([[payment, 2]]);
    expect(await linesOf(`partnerId=${songHong.id}`)).toEqual([
      [consulting, 3],
      [payment, 1],
    ]);
    // Of nobody, not of everybody.
    expect(await linesOf(`accountId=${randomUUID()}`)).toEqual([]);
    expect(await linesOf(`partnerId=${randomUUID()}`)).toEqual([]);
  });

  it('keeps the entries of a status, a kind, a document type and an author (UC 4.7 bước 8)', async () => {
    const [consulting, payment] = await postBoth();
    const chief = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, [
      View,
      Create,
      Post,
      AmendPosted,
    ]);
    const basis = await storeEvidence(app, books.company.id, chief.userId);
    await originalApi(app, chief).reverse(payment, basis.id);
    const { id: reversal } = await app.prisma.journalEntry.findFirstOrThrow({
      where: { reversesEntryId: payment },
    });
    const entriesOf = async (filter: string): Promise<string[]> => {
      const { data } = await readPage(`?from=2027-01-01&to=2027-02-28&${filter}`);
      return [...new Set(data.map(({ entryId }) => entryId))];
    };

    expect(await entriesOf('status=POSTED')).toEqual([consulting, reversal]);
    expect(await entriesOf('status=REVERSED')).toEqual([payment]);
    expect(await entriesOf('kind=NORMAL')).toEqual([consulting, payment]);
    expect(await entriesOf('kind=REVERSAL')).toEqual([reversal]);
    expect(await entriesOf(`documentTypeId=${books.voucherType.id}`)).toEqual([
      consulting,
      payment,
      reversal,
    ]);
    expect(await entriesOf(`documentTypeId=${randomUUID()}`)).toEqual([]);
    expect(await entriesOf(`createdById=${books.accountant.userId}`)).toEqual([
      consulting,
      payment,
    ]);
    expect(await entriesOf(`createdById=${chief.userId}`)).toEqual([reversal]);
  });

  it('pages by 50 lines and keeps the totals of every page', async () => {
    await postBoth();

    const second = await readPage(`?periodId=${books.january.id}&page=2`);

    expect(second.data).toEqual([]);
    expect(second.meta).toMatchObject({ page: 2, total: 5, totalDebit: 53_000_000 });
  });

  it('QT-59 d: shows the pay of a person to who may see it, and one total to the others', async () => {
    const payable = await app.prisma.account.create({
      data: {
        code: '334',
        name: 'Phải trả người lao động',
        level: 1,
        type: 'LIABILITY',
        balanceNature: 'CREDIT',
      },
    });
    const payroll = await post(
      entryOf(
        books,
        [
          lineOf(books.accounts.expense, { debit: 50_000_000 }),
          lineOf(payable, { credit: 30_000_000 }, { description: 'Lương anh An' }),
          lineOf(payable, { credit: 20_000_000 }, { description: 'Lương chị Bình' }),
        ],
        { description: 'Lương tháng 1' },
      ),
    );
    const viewer = await registerClerk(app, books.company, CompanyRole.REPORT_VIEWER, [View]);

    const detailed = await readPage(`?periodId=${books.january.id}`);
    const masked = await readPage(`?periodId=${books.january.id}`, viewer);

    expect(
      detailed.data.map(({ lineNo, credit, payrollMasked }) => [lineNo, credit, payrollMasked]),
    ).toEqual([
      [1, 0, false],
      [2, 30_000_000, false],
      [3, 20_000_000, false],
    ]);
    expect(
      masked.data.map(({ entryId, lineNo, account, credit, description, payrollMasked }) => ({
        entryId,
        lineNo,
        account: account.code,
        credit,
        description,
        payrollMasked,
      })),
    ).toEqual([
      {
        entryId: payroll,
        lineNo: 1,
        account: '6427',
        credit: 0,
        description: 'Lương tháng 1',
        payrollMasked: false,
      },
      // The two people paid become one total, on the first of their lines.
      {
        entryId: payroll,
        lineNo: 2,
        account: '334',
        credit: 50_000_000,
        description: null,
        payrollMasked: true,
      },
    ]);
    expect(masked.meta).toMatchObject({
      total: 2,
      totalDebit: 50_000_000,
      totalCredit: 50_000_000,
    });
    // UC 4.9 bước 3: a row leads to its line on the page of the entry, as the same reader sees it.
    for (const [rows, clerk] of [
      [detailed.data, books.accountant],
      [masked.data, viewer],
    ] as const) {
      const { data } = await journalApi(app.api, clerk).read(payroll);
      const { lines } = journalEntryDetailSchema.parse(data);
      expect(rows.map(({ lineId, lineNo }) => [lineId, lineNo])).toEqual(
        lines.map(({ id, lineNo }) => [id, lineNo]),
      );
    }
  });

  it('is refused to whoever does not see the journal', async () => {
    const cashier = await registerClerk(app, books.company, CompanyRole.CASHIER, []);

    expect((await read(cashier)).status).toBe(403);
    expect((await app.api.get('/general-journal')).status).toBe(401);
  });
});
