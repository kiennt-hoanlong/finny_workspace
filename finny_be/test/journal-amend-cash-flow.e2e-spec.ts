import {
  EApiErrorCode,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EJournalEntryInputMode,
  EJournalNoticeCode,
  EPermissionAction,
  ICashFlowLine,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
} from '@finny/shared';
import { Account, CompanyRole, Partner, Prisma, ReportLine } from '@prisma/client';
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
  paymentLines,
  registerClerk,
} from './support/journal-books';
import {
  amendedOf,
  amendedSchema,
  correctionsApi,
  sentLineOf,
} from './support/journal-corrections';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Classified, Excluded } = ECashFlowClassification;
const { Accountant, Auto } = ECashFlowIndicatorSource;
const { In, Out } = ECashFlowDirection;

/**
 * QT-78 g and QT-79: what becomes of the indicators and the splits an accountant made of the cash
 * lines of a posted entry, once the entry is amended.
 */
describe('Journal entries: the cash lines of an amended entry (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let corrector: IClerk;
  let colleague: IClerk;
  let api: ReturnType<typeof journalApi>;
  let g3: ReturnType<typeof correctionsApi>;

  const postEntry = async (
    lines: IJournalEntryLineInput[],
    over: Partial<IJournalEntryInput> = {},
  ): Promise<IJournalEntry> => {
    const reply = await api.create({ ...entryOf(books, lines, over), post: true });
    expect(reply.status).toBe(201);
    const saved = savedJournalEntrySchema.parse(reply.data);
    expect(saved.postResult?.posted).toBe(true);
    return saved.entry;
  };

  const read = async (id: string): Promise<IJournalEntry> =>
    journalEntryDetailSchema.parse((await api.read(id)).data);

  const amend = (entry: IJournalEntry, lines: IJournalEntryLineInput[], over: object = {}) =>
    g3.amend(entry.id, {
      version: entry.version,
      reason: 'Sửa theo ủy nhiệm chi',
      entry: amendedOf(entry, [], { lines, ...over }),
    });

  const amendAs = async (entry: IJournalEntry, lines: IJournalEntryLineInput[], over?: object) => {
    const reply = await amend(entry, lines, over);
    expect(reply.status).toBe(200);
    return amendedSchema.parse(reply.data);
  };

  /** "Sửa chỉ tiêu" on one cash line (route 6.2). */
  const choose = (
    line: ICashFlowLine | undefined,
    { id: indicatorId }: ReportLine,
    { by = corrector, reason = null }: { by?: IClerk; reason?: string | null } = {},
  ) =>
    app.api.patch(`/cash-flow-lines/${line?.id ?? ''}`, {
      token: by.token,
      companyId: by.companyId,
      body: { classification: Classified, indicatorId, version: line?.version, reason },
    });

  /** Splits a cash line in two: the first part a payment to a supplier, the other "Không tính". */
  const split = async (line: ICashFlowLine | undefined, paid: number, left: number) => {
    const reply = await app.api.post(`/cash-flow-lines/${line?.id ?? ''}/split`, {
      token: corrector.token,
      companyId: corrector.companyId,
      body: {
        current: [{ id: line?.id, version: line?.version }],
        parts: [
          {
            classification: Classified,
            indicatorId: catalogues.supplierPayments.id,
            amount: paid,
          },
          { classification: Excluded, indicatorId: null, amount: left },
        ],
        reason: 'Một phần là tiền đặt cọc',
      },
    });
    expect(reply.status).toBe(200);
  };

  const cashLinesOf = ({ cashFlowLines }: IJournalEntry) =>
    cashFlowLines.map(({ direction, amount, indicator, source }) => [
      direction,
      amount,
      indicator?.id ?? null,
      source,
    ]);

  /** The payment out of the bank against `account`, from now on under `line` of B03 (FIN-02). */
  const mapPayment = (account: Account, line: ReportLine) =>
    app.prisma.cashFlowMapping.create({
      data: { direction: 'OUTFLOW', contraAccountId: account.id, reportLineId: line.id },
    });

  /** Nợ 6427 10.000.000, Nợ 133 1.000.000 / Có 112: one cash line, with no row of the mapping. */
  const feeLines = (): IJournalEntryLineInput[] => [
    lineOf(books.accounts.expense, { debit: 10_000_000 }),
    lineOf(books.accounts.vat, { debit: 1_000_000 }),
    lineOf(books.accounts.bank, { credit: 11_000_000 }, { fundSourceId: books.vietcombankId }),
  ];

  beforeAll(async () => {
    app = await startApp();
    catalogues = await addJournalCatalogues(app);
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    books = await openJournalBooks(app, catalogues);
    const actions = [View, Create, Update, Delete, Post, AmendPosted];
    corrector = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, actions);
    colleague = await registerClerk(app, books.company, CompanyRole.CHIEF_ACCOUNTANT, actions);
    api = journalApi(app.api, corrector);
    g3 = correctionsApi(app.api, corrector);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('puts a split back together when the payment turns out to be a receipt, and says so (QT-79)', async () => {
    const entry = await postEntry(paymentLines(books));
    await split(entry.cashFlowLines[0], 12_000_000, 8_000_000);

    const { entry: turned, notices } = await amendAs(
      entry,
      entry.lines
        .map(sentLineOf)
        .map(({ debit, credit, ...line }) => ({ ...line, debit: credit, credit: debit })),
    );

    expect(notices).toEqual([{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 2 }]);
    // The money comes in now, and the mapping has no row for a receipt from a supplier.
    expect(cashLinesOf(turned)).toEqual([[In, 20_000_000, null, Auto]]);
  });

  it('says so on the line the cash is on now, once the accounts of a pair trade places (QT-79)', async () => {
    const paid = paymentLines(books).map((line) => ({ ...line, pairNo: 1 }));
    const entry = await postEntry(paid, { inputMode: EJournalEntryInputMode.Pair });
    await split(entry.cashFlowLines[0], 12_000_000, 8_000_000);
    const [debt, money] = entry.lines.map(sentLineOf);
    if (debt === undefined || money === undefined) throw new Error('A pair has two lines');
    // The form keeps the first line of a pair as the debit: only what is on each side changes.
    const onTheSideOf = (
      { id, debit, credit }: IJournalEntryLineInput,
      line: IJournalEntryLineInput,
    ) => ({ ...line, id, debit, credit });

    const { entry: turned, notices } = await amendAs(entry, [
      onTheSideOf(debt, money),
      onTheSideOf(money, debt),
    ]);

    expect(notices).toEqual([{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 1 }]);
    expect(cashLinesOf(turned)).toEqual([[In, 20_000_000, null, Auto]]);
  });

  it('keeps an indicator, then a split, when nothing but the partner changes (QT-78 g)', async () => {
    const { minhAn, songHong } = books.partners;
    const { supplierPayments, otherPayments } = catalogues;
    const posted = await postEntry(paymentLines(books));
    const paidTo = (entry: IJournalEntry, partnerId: string) =>
      entry.lines
        .map(sentLineOf)
        .map((line) => (line.partnerId === null ? line : { ...line, partnerId }));
    const partnersOf = async (journalEntryId: string) =>
      (
        await app.prisma.cashFlowLine.findMany({
          where: { journalEntryId },
          select: { contraPartnerId: true },
        })
      ).map(({ contraPartnerId }) => contraPartnerId);
    expect((await choose(posted.cashFlowLines[0], otherPayments)).status).toBe(200);

    const chosen = await amendAs(posted, paidTo(posted, songHong.id));

    expect(chosen.notices).toEqual([]);
    expect(cashLinesOf(chosen.entry)).toEqual([[Out, 20_000_000, otherPayments.id, Accountant]]);
    expect(await partnersOf(posted.id)).toEqual([songHong.id]);

    await split(chosen.entry.cashFlowLines[0], 12_000_000, 8_000_000);
    const parted = await amendAs(chosen.entry, paidTo(chosen.entry, minhAn.id));

    expect(parted.notices).toEqual([]);
    expect(cashLinesOf(parted.entry)).toEqual([
      [Out, 12_000_000, supplierPayments.id, Accountant],
      [Out, 8_000_000, null, Accountant],
    ]);
    expect(await partnersOf(posted.id)).toEqual([minhAn.id, minhAn.id]);
  });

  it('keeps a cash line whole for the choice made on it, though the mapping would cut it by now', async () => {
    const { supplierPayments, otherPayments } = catalogues;
    const [toChoose, toSplit, untouched] = [
      await postEntry(feeLines()),
      await postEntry(feeLines()),
      await postEntry(feeLines()),
    ];
    expect(cashLinesOf(toChoose)).toEqual([[Out, 11_000_000, null, Auto]]);
    expect((await choose(toChoose.cashFlowLines[0], otherPayments)).status).toBe(200);
    await split(toSplit.cashFlowLines[0], 6_000_000, 5_000_000);
    // From here on the tax goes to a line of its own.
    await mapPayment(books.accounts.vat, supplierPayments);
    const describe = (entry: IJournalEntry) =>
      amendAs(entry, entry.lines.map(sentLineOf), { description: 'Phí tư vấn tháng 1' });

    const chosen = await describe(toChoose);
    expect(cashLinesOf(chosen.entry)).toEqual([[Out, 11_000_000, otherPayments.id, Accountant]]);
    const parted = await describe(toSplit);
    expect(parted.notices).toEqual([]);
    expect(cashLinesOf(parted.entry)).toEqual([
      [Out, 6_000_000, supplierPayments.id, Accountant],
      [Out, 5_000_000, null, Accountant],
    ]);
    // Nobody chose anything there: it is looked up again, as when it was posted.
    expect(cashLinesOf((await describe(untouched)).entry)).toEqual([
      [Out, 10_000_000, null, Auto],
      [Out, 1_000_000, supplierPayments.id, Auto],
    ]);
  });

  it('leaves two choices apart, each with who made it and why, though the mapping would join them by now (QT-79 d)', async () => {
    const { supplierPayments, otherPayments } = catalogues;
    const taxApart = await mapPayment(books.accounts.vat, supplierPayments);
    const posted = await postEntry(feeLines());
    const [fee, tax] = posted.cashFlowLines;
    const choices = [
      [fee, { by: corrector, reason: 'Phí tư vấn' }],
      [tax, { by: colleague, reason: 'Thuế của phí tư vấn' }],
    ] as const;
    for (const [line, how] of choices) {
      expect((await choose(line, otherPayments, how)).status).toBe(200);
    }
    const readChoices = () =>
      app.prisma.cashFlowLine.findMany({
        where: { journalEntryId: posted.id },
        orderBy: { groupNo: 'asc' },
        select: {
          id: true,
          amount: true,
          indicatorId: true,
          editedById: true,
          editedAt: true,
          editReason: true,
        },
      });
    const chosen = await readChoices();
    expect(chosen.map(({ editedById, editReason }) => [editedById, editReason])).toEqual([
      [corrector.userId, 'Phí tư vấn'],
      [colleague.userId, 'Thuế của phí tư vấn'],
    ]);
    await app.prisma.cashFlowMapping.delete({ where: { id: taxApart.id } });

    const { entry } = await amendAs(posted, posted.lines.map(sentLineOf), {
      description: 'Phí tư vấn tháng 1',
    });

    expect(cashLinesOf(entry)).toEqual([
      [Out, 10_000_000, otherPayments.id, Accountant],
      [Out, 1_000_000, otherPayments.id, Accountant],
    ]);
    expect(await readChoices()).toEqual(chosen);
  });

  describe('paid to several suppliers', () => {
    type TSupplier = 'minhAn' | 'songHong' | 'anPhat' | 'thangLong';
    let suppliers: Record<TSupplier, Partner>;

    beforeEach(async () => {
      suppliers = {
        ...books.partners,
        anPhat: await addSupplier(app, corrector, 'DT00301', 'Công ty An Phát'),
        thangLong: await addSupplier(app, corrector, 'DT00302', 'Công ty Thăng Long'),
      };
    });

    /** Nợ 331 for each supplier, in their order / Có 112. */
    const payments = (paid: readonly (readonly [TSupplier, number])[]) => [
      ...paid.map(([supplier, debit]) =>
        lineOf(books.accounts.payable, { debit }, { partnerId: suppliers[supplier].id }),
      ),
      lineOf(
        books.accounts.bank,
        { credit: paid.reduce((total, [, amount]) => total + amount, 0) },
        { fundSourceId: books.vietcombankId },
      ),
    ];

    /** `lines`: the lines of before the payments are on now, `null` for a new one. */
    interface ICorrection {
      before: [TSupplier, number][];
      chosen: number;
      after: [TSupplier, number][];
      lines: (number | null)[];
      choiceOn: number | null;
    }

    it.each<[string, ICorrection]>([
      [
        'both partners corrected',
        {
          before: [
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ],
          chosen: 0,
          after: [
            ['anPhat', 20_000_000],
            ['thangLong', 30_000_000],
          ],
          lines: [0, 1],
          choiceOn: 0,
        },
      ],
      [
        'that payment taken away, the partner of the other corrected',
        {
          before: [
            ['minhAn', 40_000_000],
            ['songHong', 30_000_000],
          ],
          chosen: 0,
          after: [['anPhat', 30_000_000]],
          lines: [1],
          choiceOn: null,
        },
      ],
      [
        'its partner corrected, the other payment taken away',
        {
          before: [
            ['minhAn', 10_000_000],
            ['songHong', 20_000_000],
          ],
          chosen: 1,
          after: [['anPhat', 20_000_000]],
          lines: [1],
          choiceOn: 0,
        },
      ],
      [
        'its partner corrected, a new payment above it',
        {
          before: [['minhAn', 20_000_000]],
          chosen: 0,
          after: [
            ['thangLong', 40_000_000],
            ['anPhat', 20_000_000],
          ],
          lines: [null, 0],
          choiceOn: 1,
        },
      ],
    ])(
      'leaves an indicator on the payment it was chosen for: %s (QT-78 g)',
      async (_case, { before, chosen, after, lines, choiceOn }) => {
        const { supplierPayments, otherPayments } = catalogues;
        const posted = await postEntry(payments(before));
        expect((await choose(posted.cashFlowLines[chosen], otherPayments)).status).toBe(200);
        const ids = [...lines, before.length].map((line) =>
          line === null ? undefined : posted.lines[line]?.id,
        );

        const { entry, notices } = await amendAs(
          posted,
          payments(after).map((line, index) => ({ ...line, id: ids[index] })),
        );

        expect(notices).toEqual([]);
        expect(cashLinesOf(entry)).toEqual(
          after.map(([, amount], index) =>
            index === choiceOn
              ? [Out, amount, otherPayments.id, Accountant]
              : [Out, amount, supplierPayments.id, Auto],
          ),
        );
        // Data-design 3.6: its cash line goes on with it, else as the one at its place.
        const goesOnAs = entry.cashFlowLines.findIndex(
          ({ id }) => id === posted.cashFlowLines[chosen]?.id,
        );
        expect(goesOnAs).toBe(choiceOn ?? chosen);
      },
    );

    it.each<[string, after: [TSupplier, TSupplier], goesOnAs: number]>([
      ['both partners corrected', ['anPhat', 'thangLong'], 0],
      ['the partner of the first corrected', ['anPhat', 'minhAn'], 1],
    ])('leaves it on both lines of that payment: %s (QT-78 g)', async (_case, after, goesOnAs) => {
      const { otherPayments } = catalogues;
      const posted = await postEntry(
        payments([
          ['minhAn', 12_000_000],
          ['minhAn', 8_000_000],
        ]),
      );
      const [chosen] = posted.cashFlowLines;
      expect(chosen?.amount).toBe(20_000_000);
      expect((await choose(chosen, otherPayments)).status).toBe(200);

      const { entry, notices } = await amendAs(
        posted,
        posted.lines.map(sentLineOf).map((line, index) => {
          const supplier = after[index];
          return supplier === undefined ? line : { ...line, partnerId: suppliers[supplier].id };
        }),
      );

      expect(notices).toEqual([]);
      expect(cashLinesOf(entry)).toEqual([
        [Out, 12_000_000, otherPayments.id, Accountant],
        [Out, 8_000_000, otherPayments.id, Accountant],
      ]);
      // Data-design 3.6: the cash line of before goes on for its own partner, if that one is there.
      expect(entry.cashFlowLines.findIndex(({ id }) => id === chosen?.id)).toBe(goesOnAs);
    });
  });

  describe('when an accountant changes the cash line while another one amends the entry', () => {
    const holdEntry = (id: string) => (tx: Prisma.TransactionClient) =>
      tx.$queryRaw`SELECT 1 FROM "journal_entries" WHERE "id" = ${id} FOR UPDATE`;
    const resized = (entry: IJournalEntry) =>
      entry.lines.map(sentLineOf).map((line) => ({
        ...line,
        debit: line.debit === 0 ? 0 : 25_000_000,
        credit: line.credit === 0 ? 0 : 25_000_000,
      }));

    it('keeps the indicator, chosen first', async () => {
      const entry = await postEntry(paymentLines(books));

      const [chosen, amended] = await runInOrder(
        app,
        holdEntry(entry.id),
        () => choose(entry.cashFlowLines[0], catalogues.otherPayments),
        () => amend(entry, resized(entry)),
      );

      expect([chosen.status, amended.status]).toEqual([200, 200]);
      expect(cashLinesOf(await read(entry.id))).toEqual([
        [Out, 25_000_000, catalogues.otherPayments.id, Accountant],
      ]);
    });

    it('tells the one who chooses after it that the cash line changed', async () => {
      const entry = await postEntry(paymentLines(books));

      const [amended, chosen] = await runInOrder(
        app,
        holdEntry(entry.id),
        () => amend(entry, resized(entry)),
        () => choose(entry.cashFlowLines[0], catalogues.otherPayments),
      );

      expect(amended.status).toBe(200);
      expect([chosen.status, chosen.code]).toEqual([409, EApiErrorCode.CashFlowLineStale]);
      expect(cashLinesOf(await read(entry.id))).toEqual([
        [Out, 25_000_000, catalogues.supplierPayments.id, Auto],
      ]);
    });
  });
});
