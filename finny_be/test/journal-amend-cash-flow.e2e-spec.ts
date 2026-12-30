import {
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
import { cutByPartner, tieToCompany } from './support/cash-flow-groups';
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
import { readChangeByCaller, readChangeByOther } from './support/journal-changes';
import {
  amendedOf,
  amendedSchema,
  correctionsApi,
  sentLineOf,
} from './support/journal-corrections';
import { journalEntryDetailSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { mentionsSchema } from './support/schemas';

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

  describe('paid to several partners', () => {
    type TSupplier = 'minhAn' | 'songHong' | 'anPhat' | 'thangLong';
    type TPayments = readonly (readonly [TSupplier, number])[];
    let suppliers: Record<TSupplier, Partner>;

    beforeEach(async () => {
      suppliers = {
        ...books.partners,
        anPhat: await addSupplier(app, corrector, 'DT00301', 'Công ty An Phát'),
        thangLong: await addSupplier(app, corrector, 'DT00302', 'Công ty Thăng Long'),
      };
    });

    /** Nợ 331 for each supplier, in their order / Có 112. */
    const payments = (paid: TPayments) => [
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
      before: TPayments;
      after: TPayments;
      lines: (number | null)[];
    }

    /** The payments of an entry amended to `after`; the line on the bank is the last one. */
    const correct = (posted: IJournalEntry, { after, lines }: Omit<ICorrection, 'before'>) => {
      const ids = [...lines, posted.lines.length - 1].map((line) =>
        line === null ? undefined : posted.lines[line]?.id,
      );
      return amendAs(
        posted,
        payments(after).map((line, index) => ({ ...line, id: ids[index] })),
      );
    };

    /** The books from before QT-78 b: a cash line for each partner. */
    it.each<[string, ICorrection & { chosen: number; choiceOn: number | null }]>([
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
        'its partner corrected to that of the other payment',
        {
          before: [
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ],
          chosen: 1,
          after: [
            ['minhAn', 20_000_000],
            ['minhAn', 30_000_000],
          ],
          lines: [0, 1],
          choiceOn: 1,
        },
      ],
    ])(
      'leaves an indicator on the payment it was chosen for, a cash line of its own: %s (QT-78 g)',
      async (_case, { before, chosen, after, lines, choiceOn }) => {
        const { supplierPayments, otherPayments } = catalogues;
        const saved = await postEntry(payments(before));
        await cutByPartner(app, saved);
        const posted = await read(saved.id);
        expect((await choose(posted.cashFlowLines[chosen], otherPayments)).status).toBe(200);

        const { entry, notices } = await correct(posted, { after, lines });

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

    it.each<[string, ICorrection]>([
      [
        'both partners corrected',
        {
          before: [
            ['minhAn', 12_000_000],
            ['minhAn', 8_000_000],
          ],
          after: [
            ['anPhat', 12_000_000],
            ['thangLong', 8_000_000],
          ],
          lines: [0, 1],
        },
      ],
      [
        'the partner of the first corrected',
        {
          before: [
            ['minhAn', 12_000_000],
            ['minhAn', 8_000_000],
          ],
          after: [
            ['anPhat', 12_000_000],
            ['minhAn', 8_000_000],
          ],
          lines: [0, 1],
        },
      ],
      [
        'one partner corrected to the other',
        {
          before: [
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ],
          after: [
            ['minhAn', 20_000_000],
            ['minhAn', 30_000_000],
          ],
          lines: [0, 1],
        },
      ],
      [
        'its partner corrected, a new payment above it',
        {
          before: [['minhAn', 20_000_000]],
          after: [
            ['thangLong', 40_000_000],
            ['anPhat', 20_000_000],
          ],
          lines: [null, 0],
        },
      ],
      [
        'its partner corrected, a new payment to the one of before',
        {
          before: [['minhAn', 20_000_000]],
          after: [
            ['songHong', 20_000_000],
            ['minhAn', 5_000_000],
          ],
          lines: [0, null],
        },
      ],
    ])(
      'leaves an indicator on the cash line of all its payments: %s (QT-78 b, g)',
      async (_case, { before, ...correction }) => {
        const { supplierPayments, otherPayments } = catalogues;
        const total = (paid: TPayments) => paid.reduce((sum, [, amount]) => sum + amount, 0);
        const posted = await postEntry(payments(before));
        expect(cashLinesOf(posted)).toEqual([[Out, total(before), supplierPayments.id, Auto]]);
        const [line] = posted.cashFlowLines;
        expect((await choose(line, otherPayments, { reason: 'Trả nợ vay' })).status).toBe(200);
        const readChoice = () =>
          app.prisma.cashFlowLine.findUniqueOrThrow({
            where: { id: line?.id },
            select: { indicatorId: true, editedById: true, editedAt: true, editReason: true },
          });
        const chosen = await readChoice();

        const { entry, notices } = await correct(posted, correction);

        expect(notices).toEqual([]);
        expect(cashLinesOf(entry)).toEqual([
          [Out, total(correction.after), otherPayments.id, Accountant],
        ]);
        expect(await readChoice()).toEqual(chosen);
        expect(chosen).toMatchObject({ editedById: corrector.userId, editReason: 'Trả nợ vay' });
      },
    );

    it('leaves it on what is left of them, amended once more', async () => {
      const { otherPayments } = catalogues;
      const posted = await postEntry(payments([['minhAn', 20_000_000]]));
      expect((await choose(posted.cashFlowLines[0], otherPayments)).status).toBe(200);

      const { entry: joined } = await correct(posted, {
        after: [
          ['songHong', 40_000_000],
          ['minhAn', 20_000_000],
        ],
        lines: [null, 0],
      });
      const { entry: left } = await correct(joined, {
        after: [['songHong', 40_000_000]],
        lines: [0],
      });

      expect(cashLinesOf(left)).toEqual([[Out, 40_000_000, otherPayments.id, Accountant]]);
    });

    it('keeps a split whoever its payments are to by now, while the money is the same (QT-79)', async () => {
      const { supplierPayments } = catalogues;
      const posted = await postEntry(
        payments([
          ['minhAn', 20_000_000],
          ['songHong', 30_000_000],
        ]),
      );
      await split(posted.cashFlowLines[0], 20_000_000, 30_000_000);

      const { entry, notices } = await correct(posted, {
        after: [
          ['minhAn', 20_000_000],
          ['minhAn', 30_000_000],
        ],
        lines: [0, 1],
      });

      expect(notices).toEqual([]);
      expect(cashLinesOf(entry)).toEqual([
        [Out, 20_000_000, supplierPayments.id, Accountant],
        [Out, 30_000_000, null, Accountant],
      ]);
    });

    describe('some of them companies of the group (QT-78 h)', () => {
      beforeEach(async () => {
        await tieToCompany(app, suppliers.anPhat);
        await tieToCompany(app, suppliers.thangLong);
      });

      /** The cash lines of the entry, whether each is within the group, and what was chosen. */
      const marksOf = async (journalEntryId: string) =>
        (
          await app.prisma.cashFlowLine.findMany({
            where: { journalEntryId },
            orderBy: [{ groupNo: 'asc' }, { partNo: 'asc' }],
            include: { contraPartner: true },
          })
        ).map(({ amount, contraPartner, indicatorId, editReason }) => [
          amount.toNumber(),
          contraPartner?.internalCompanyId != null,
          indicatorId,
          editReason,
        ]);

      it('goes on for both cash lines, once one payment of the one it was chosen for is to such a company', async () => {
        const { otherPayments } = catalogues;
        const posted = await postEntry(
          payments([
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ]),
        );
        const [line] = posted.cashFlowLines;
        expect((await choose(line, otherPayments, { reason: 'Trả nợ vay' })).status).toBe(200);

        const { entry, notices } = await correct(posted, {
          after: [
            ['anPhat', 20_000_000],
            ['songHong', 30_000_000],
          ],
          lines: [0, 1],
        });

        expect(notices).toEqual([]);
        expect(await marksOf(posted.id)).toEqual([
          [20_000_000, true, otherPayments.id, 'Trả nợ vay'],
          [30_000_000, false, otherPayments.id, 'Trả nợ vay'],
        ]);
        // Data-design 3.6: the cash line of before goes on as the one with its mark.
        expect(entry.cashFlowLines.map(({ id }) => id === line?.id)).toEqual([false, true]);

        // The partner put back, it is the one cash line it was.
        const again = await correct(entry, {
          after: [
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ],
          lines: [0, 1],
        });
        expect(again.notices).toEqual([]);
        expect(await marksOf(posted.id)).toEqual([
          [50_000_000, false, otherPayments.id, 'Trả nợ vay'],
        ]);
        expect(again.entry.cashFlowLines.map(({ id }) => id)).toEqual([line?.id]);
      });

      it('is given up when it is a split, which no longer is one cash line, and says so (QT-79)', async () => {
        const { supplierPayments } = catalogues;
        const posted = await postEntry(
          payments([
            ['minhAn', 20_000_000],
            ['songHong', 30_000_000],
          ]),
        );
        await split(posted.cashFlowLines[0], 35_000_000, 15_000_000);

        const { notices } = await correct(posted, {
          after: [
            ['anPhat', 20_000_000],
            ['songHong', 30_000_000],
          ],
          lines: [0, 1],
        });

        expect(notices).toEqual([{ code: EJournalNoticeCode.CashFlowSplitReset, lineNo: 3 }]);
        expect(await marksOf(posted.id)).toEqual([
          [20_000_000, true, supplierPayments.id, null],
          [30_000_000, false, supplierPayments.id, null],
        ]);
      });

      it('stays on all of them, another payment corrected to a partner of theirs, amended once more', async () => {
        const { supplierPayments, otherPayments } = catalogues;
        const paid = (last: TPayments[number]): TPayments => [
          ['minhAn', 20_000_000],
          ['songHong', 30_000_000],
          last,
        ];
        const posted = await postEntry(payments(paid(['anPhat', 10_000_000])));
        const [line] = posted.cashFlowLines;
        expect((await choose(line, otherPayments, { reason: 'Trả nợ vay' })).status).toBe(200);

        const lines = [0, 1, 2];
        const { entry } = await correct(posted, { after: paid(['minhAn', 10_000_000]), lines });
        await correct(entry, { after: paid(['minhAn', 12_000_000]), lines });

        expect(await marksOf(posted.id)).toEqual([
          [50_000_000, false, otherPayments.id, 'Trả nợ vay'],
          [12_000_000, false, supplierPayments.id, null],
        ]);
      });

      it.each<[string, after: TPayments, internal: [boolean, boolean]]>([
        [
          'its partner corrected to that company too',
          [
            ['anPhat', 15_000_000],
            ['anPhat', 5_000_000],
          ],
          [true, true],
        ],
        [
          'the two partners having traded places',
          [
            ['minhAn', 15_000_000],
            ['anPhat', 5_000_000],
          ],
          [false, true],
        ],
      ])('stays with the money it was chosen for: %s', async (_case, after, internal) => {
        const { supplierPayments, otherPayments } = catalogues;
        const posted = await postEntry(
          payments([
            ['anPhat', 15_000_000],
            ['minhAn', 5_000_000],
          ]),
        );
        expect(await marksOf(posted.id)).toEqual([
          [15_000_000, true, supplierPayments.id, null],
          [5_000_000, false, supplierPayments.id, null],
        ]);
        const chosen = await choose(posted.cashFlowLines[1], otherPayments, { reason: 'Trả vay' });
        expect(chosen.status).toBe(200);

        const { notices } = await correct(posted, { after, lines: [0, 1] });

        expect(notices).toEqual([]);
        expect(await marksOf(posted.id)).toEqual([
          [15_000_000, internal[0], supplierPayments.id, null],
          [5_000_000, internal[1], otherPayments.id, 'Trả vay'],
        ]);
      });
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

    it('tells the one who chooses after it that the entry changed, and by whom', async () => {
      const entry = await postEntry(paymentLines(books));
      const chooseAs = (by: IClerk) =>
        choose(entry.cashFlowLines[0], catalogues.otherPayments, { by });

      const [amended, chosen] = await runInOrder(
        app,
        holdEntry(entry.id),
        () => amend(entry, resized(entry)),
        () => chooseAs(colleague),
      );

      expect([amended.status, chosen.status]).toEqual([200, 409]);
      expect(mentionsSchema.parse(chosen.body)).toMatchObject(
        await readChangeByOther(app, entry.id, CompanyRole.CHIEF_ACCOUNTANT),
      );
      const own = await chooseAs(corrector);
      expect(own.status).toBe(409);
      expect(mentionsSchema.parse(own.body)).toMatchObject(await readChangeByCaller(app, entry.id));
      expect(cashLinesOf(await read(entry.id))).toEqual([
        [Out, 25_000_000, catalogues.supplierPayments.id, Auto],
      ]);
    });
  });
});
