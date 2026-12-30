import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  EDocumentNumberSource,
  EJournalAttachmentPurpose,
  EJournalBlockerCode,
  EJournalEntryAction,
  EJournalEntryInputMode,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EJournalHistoryAction,
  EJournalIssueCode,
  EPermissionAction,
  ICashFlowLine,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
} from '@finny/shared';
import { CompanyRole, Prisma } from '@prisma/client';
import { ITestApp, startApp } from './support/app';
import { cutByPartner, tieToCompany } from './support/cash-flow-groups';
import {
  bulkAssignResultSchema,
  cashFlowLineDetailSchema,
  cashFlowLinePageSchema,
} from './support/cash-flow-schemas';
import { resetDatabase } from './support/database';
import {
  addJournalCatalogues,
  addSupplier,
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
import { readChangeByOther } from './support/journal-changes';
import {
  amendCheckSchema,
  amendedSchema,
  correctionsApi,
  evidenceOf,
  reversalOf,
  reversedSchema,
  sentBack,
  sentLineOf,
} from './support/journal-corrections';
import { journalHistorySchema } from './support/journal-read-schemas';
import {
  issuesRefusalSchema,
  journalEntryDetailSchema,
  savedJournalEntrySchema,
} from './support/journal-schemas';
import { runInOrder } from './support/overlap';
import { integritySchema, nightOf, reconciliationApi, runNight } from './support/reconciliation';
import { fieldsRejectedSchema, mentionsSchema } from './support/schemas';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Line, Pair } = EJournalEntryInputMode;

const dong = (amount: number): Prisma.Decimal => new Prisma.Decimal(amount);

const withAmount = (line: IJournalEntryLineInput, amount: number): IJournalEntryLineInput => ({
  ...line,
  debit: line.debit === 0 ? 0 : amount,
  credit: line.credit === 0 ? 0 : amount,
});

/** The lines the form sends, each amount of money made `amount`. */
const linesOver = (entry: IJournalEntry, amount: number): IJournalEntryLineInput[] =>
  entry.lines.map((line) => withAmount(sentLineOf(line), amount));

/**
 * FIN-13 UC 4.5, 1d and 4e: a reversal is amended and cancelled as any posted entry. Cancelled, it
 * gives the entry it turned around back to the books in the same write.
 */
describe('Journal entries: a reversal amended or cancelled (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let corrector: IClerk;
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

  const reverse = async (entry: IJournalEntry, over: object = {}): Promise<IJournalEntry> => {
    const basis = await storeEvidence(app, books.company.id, corrector.userId);
    const reply = await g3.reverse(entry.id, reversalOf(entry, basis.id, over));
    expect(reply.status).toBe(201);
    return reversedSchema.parse(reply.data).entry;
  };

  const read = async (id: string) => journalEntryDetailSchema.parse((await api.read(id)).data);

  const amend = (entry: IJournalEntry, over: object = {}) =>
    g3.amend(entry.id, {
      version: entry.version,
      reason: 'Sửa theo biên bản',
      entry: sentBack(entry, over),
    });

  const amendAs = async (entry: IJournalEntry, over: object) => {
    const reply = await amend(entry, over);
    expect(reply.status).toBe(200);
    return amendedSchema.parse(reply.data);
  };

  /** Why an amendment is refused with what else is wrong in the entry. */
  const issuesOf = async (entry: IJournalEntry, over: object) => {
    const reply = await amend(entry, over);
    expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryPostBlocked]);
    return issuesRefusalSchema.parse(reply.body).details;
  };

  /** "Sửa chỉ tiêu" on one cash line: an indicator, or "Không tính" (route 6.2). */
  const choose = (line: ICashFlowLine | undefined, indicatorId: string | null) =>
    app.api.patch(`/cash-flow-lines/${line?.id ?? ''}`, {
      token: corrector.token,
      companyId: corrector.companyId,
      body: {
        classification:
          indicatorId === null
            ? ECashFlowClassification.Excluded
            : ECashFlowClassification.Classified,
        indicatorId,
        version: line?.version,
        reason: null,
      },
    });

  const cashLineOf = (entry: IJournalEntry, amount: number): ICashFlowLine => {
    const found = entry.cashFlowLines.find((line) => line.amount === amount);
    if (found === undefined) {
      throw new Error(`No cash line of ${amount}`);
    }
    return found;
  };

  /** Two payments of 20.000.000 to the same supplier, a pair each. */
  const twoPayments = (): IJournalEntryLineInput[] =>
    [...paymentLines(books), ...paymentLines(books)].map((line, index) => ({
      ...line,
      pairNo: Math.floor(index / 2) + 1,
    }));

  const cancel = (entry: Pick<IJournalEntry, 'id' | 'version'>, reason = 'Đảo nhầm bút toán') =>
    g3.cancel(entry.id, { version: entry.version, reason });

  const balancesOf = async (accountId: string) =>
    app.prisma.accountBalance.findMany({
      where: { companyId: books.company.id, accountId },
      orderBy: { period: { startDate: 'asc' } },
      select: { periodId: true, debit: true, credit: true },
    });

  /** The cash moves the books count in a month (route 6.1). */
  const cashMovesOf = async (periodId: string) => {
    const reply = await app.api.get(`/cash-flow-lines?periodId=${periodId}`, corrector);
    return cashFlowLinePageSchema
      .parse(reply.body)
      .data.map(({ entry, direction, amount, indicator }) => ({
        entryId: entry.id,
        direction,
        amount,
        indicatorId: indicator?.id,
      }));
  };

  /** The lock every posting and correction of the company takes first. */
  const holdLedger = (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT 1 FROM "ledger_states" WHERE "companyId" = ${books.company.id} FOR UPDATE`;

  const lockPeriod = (id: string) =>
    app.prisma.accountingPeriod.update({ where: { id }, data: { status: 'LOCKED' } });

  const readLogAfter = async (seq: number) =>
    app.prisma.auditLog.findMany({
      where: { seq: { gt: seq } },
      orderBy: { seq: 'asc' },
      select: { action: true, objectType: true, objectId: true, before: true, after: true },
    });

  const lastLogged = async (): Promise<number> =>
    (await app.prisma.auditLog.findFirstOrThrow({ orderBy: { seq: 'desc' } })).seq;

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
      Delete,
      Post,
      AmendPosted,
    ]);
    api = journalApi(app.api, corrector);
    g3 = correctionsApi(app.api, corrector);
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  it('may be amended and cancelled, and is not turned around in its turn (1d)', async () => {
    const reversal = await reverse(await postEntry(paymentLines(books)));

    const reply = await g3.check(reversal.id, reversal.version);

    expect(amendCheckSchema.parse(reply.data)).toEqual({
      amend: { allowed: true, blockers: [] },
      cancel: { allowed: true, blockers: [] },
      reverse: {
        allowed: false,
        blockers: [{ code: EJournalBlockerCode.KindNotNormal, severity: 'ERROR' }],
      },
      // No earlier than the entry it turned around (4e).
      amendPostingDateRange: { from: '2027-01-12', to: '2027-02-28' },
      reversalPostingDateRange: null,
      reversalDescription: '',
    });
    const { allowedActions } = await read(reversal.id);
    expect(allowedActions).toEqual(
      expect.arrayContaining([EJournalEntryAction.Amend, EJournalEntryAction.Cancel]),
    );
    expect(allowedActions).not.toContain(EJournalEntryAction.Reverse);
  });

  describe('amended', () => {
    it.each([Line, Pair])(
      'takes the form as it was opened for no change, the entry made by %s (3b)',
      async (inputMode) => {
        const lines = [...paymentLines(books), ...paymentLines(books)].map((line, index) => ({
          ...line,
          pairNo: inputMode === Pair ? Math.floor(index / 2) + 1 : null,
        }));
        const reversal = await reverse(await postEntry(lines, { inputMode }));

        const reply = await amend(reversal);

        expect([reply.status, reply.code]).toEqual([422, EApiErrorCode.JournalEntryNoChange]);
        expect(await read(reversal.id)).toMatchObject({
          version: reversal.version,
          revisionCount: 0,
          attachments: [{ purpose: EJournalAttachmentPurpose.ReversalBasis }],
        });
      },
    );

    it('is moved past a due date it took over, but not past one typed on it (9j)', async () => {
      const lines = consultingLines(books).map((line) =>
        line.partnerId === null ? line : { ...line, dueDate: '2027-02-08' },
      );
      const reversal = await reverse(await postEntry(lines));

      const { entry } = await amendAs(reversal, {
        postingDate: '2027-02-10',
        documentDate: '2027-02-10',
      });
      expect(entry.lines.map(({ dueDate }) => dueDate)).toEqual([null, null, '2027-02-08']);

      const typed = sentBack(entry).lines.map((line) =>
        line.dueDate === null ? line : { ...line, dueDate: '2027-02-09' },
      );
      expect(await issuesOf(entry, { lines: typed })).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
          lineNo: 3,
        }),
      ]);
    });

    it('keeps a file as the basis it was attached as; one is replaced, the last not taken away', async () => {
      const reversal = await reverse(await postEntry(consultingLines(books)));
      const [basis] = reversal.attachments;
      const right = await storeEvidence(app, books.company.id, corrector.userId);

      const none = await amend(reversal, { description: 'Đảo chi phí tư vấn', attachments: [] });
      expect(none.status).toBe(400);
      expect(fieldsRejectedSchema.parse(none.body).fieldErrors).toEqual([
        { field: 'attachments', code: EApiErrorCode.FieldRequired, mentions: [] },
      ]);
      expect((await read(reversal.id)).attachments).toHaveLength(1);

      const described = await amendAs(reversal, { description: 'Đảo chi phí tư vấn' });
      expect(described.entry).toMatchObject({
        description: 'Đảo chi phí tư vấn',
        revisionCount: 1,
        attachments: [{ id: basis?.id, purpose: EJournalAttachmentPurpose.ReversalBasis }],
      });

      const replaced = await amendAs(described.entry, { attachments: [evidenceOf(right.id)] });
      expect(replaced.entry.attachments).toMatchObject([
        { storedFileId: right.id, purpose: EJournalAttachmentPurpose.ReversalBasis },
      ]);
    });

    it('keeps the cash lines of its original while the money is the same, whatever the mapping says by now', async () => {
      const reversal = await reverse(await postEntry(paymentLines(books)));
      await app.prisma.cashFlowMapping.updateMany({
        where: { contraAccountId: books.accounts.payable.id },
        data: { reportLineId: catalogues.otherPayments.id },
      });

      const described = await amendAs(reversal, { description: 'Đảo ủy nhiệm chi' });
      const resized = await amendAs(described.entry, { lines: linesOver(reversal, 15_000_000) });

      expect(described.entry.cashFlowLines).toEqual(reversal.cashFlowLines);
      expect(described.entry.cashFlowLines).toMatchObject([
        { direction: ECashFlowDirection.In, indicator: { id: catalogues.supplierPayments.id } },
      ]);
      // Other money: looked up again, as the payment it takes back (QT-78 f), and still coming in.
      expect(resized.entry.cashFlowLines).toMatchObject([
        {
          amount: 15_000_000,
          direction: ECashFlowDirection.In,
          source: ECashFlowIndicatorSource.Auto,
          indicator: { id: catalogues.otherPayments.id },
        },
      ]);
      expect(await balancesOf(books.accounts.bank.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(20_000_000) },
        { periodId: books.february.id, debit: dong(15_000_000), credit: dong(0) },
      ]);
    });

    it('keeps those of the pairs that still turn one of its original around, and changes only its own by hand (M-18)', async () => {
      const original = await postEntry(twoPayments(), { inputMode: Pair });
      const reversal = await reverse(original);
      await app.prisma.cashFlowMapping.updateMany({
        where: { contraAccountId: books.accounts.payable.id },
        data: { reportLineId: catalogues.otherPayments.id },
      });

      // The description alone: the cash lines stay those of the original.
      const described = await amendAs(reversal, { description: 'Đảo ủy nhiệm chi' });
      expect(described.entry.allowedActions).not.toContain(EJournalEntryAction.EditCashFlow);
      const ofOriginal = await choose(
        cashLineOf(described.entry, 20_000_000),
        catalogues.otherPayments.id,
      );
      expect([ofOriginal.status, ofOriginal.code]).toEqual([
        409,
        EApiErrorCode.CashFlowEntryIsReversal,
      ]);

      // Other money in the second pair: only its line is looked up again.
      const { entry } = await amendAs(described.entry, {
        lines: described.entry.lines
          .map(sentLineOf)
          .map((line) => (line.pairNo === 2 ? withAmount(line, 15_000_000) : line)),
      });
      expect(cashLineOf(entry, 20_000_000).indicator?.id).toBe(catalogues.supplierPayments.id);
      expect(cashLineOf(entry, 15_000_000).indicator?.id).toBe(catalogues.otherPayments.id);
      expect(entry.allowedActions).toContain(EJournalEntryAction.EditCashFlow);
      const kept = await choose(cashLineOf(entry, 20_000_000), catalogues.otherPayments.id);
      expect(kept.code).toBe(EApiErrorCode.CashFlowEntryIsReversal);
      const own = await choose(cashLineOf(entry, 15_000_000), catalogues.supplierPayments.id);
      expect(own.status).toBe(200);

      // The one kept still follows its original; the one of its own does not.
      const [first] = original.cashFlowLines;
      expect((await choose(first, catalogues.otherPayments.id)).status).toBe(200);
      const followed = await read(reversal.id);
      expect(cashLineOf(followed, 20_000_000)).toMatchObject({
        indicator: { id: catalogues.otherPayments.id },
        source: ECashFlowIndicatorSource.Accountant,
      });
      expect(cashLineOf(followed, 15_000_000).indicator?.id).toBe(catalogues.supplierPayments.id);
    });

    it.each<[string, (lines: IJournalEntryLineInput[]) => IJournalEntryLineInput[]]>([
      [
        'takes back other money',
        (lines) => lines.map((line) => (line.pairNo === 1 ? withAmount(line, 15_000_000) : line)),
      ],
      [
        'is taken away',
        (lines) =>
          lines.filter(({ pairNo }) => pairNo === 2).map((line) => ({ ...line, pairNo: 1 })),
      ],
    ])(
      'keeps the indicator of a pair, and its own alone, when the other one, alike, %s (M-18)',
      async (_change, change) => {
        const original = await postEntry(twoPayments(), { inputMode: Pair });
        const [first, second] = original.cashFlowLines;
        expect((await choose(second, catalogues.otherPayments.id)).status).toBe(200);
        const reversal = await reverse(original);

        // As the form sends them, the debit of a pair first: the lines change their numbers.
        const { entry } = await amendAs(reversal, { lines: change(sentBack(reversal).lines) });

        const left = cashLineOf(entry, 20_000_000);
        expect(left.indicator?.id).toBe(catalogues.otherPayments.id);
        // It takes back the second payment: a change on the first is none of its own.
        expect((await choose(first, null)).status).toBe(200);
        expect(cashLineOf(await read(reversal.id), 20_000_000)).toEqual(left);
        expect(
          (await choose((await read(original.id)).cashFlowLines[1], catalogues.supplierPayments.id))
            .status,
        ).toBe(200);
        expect(cashLineOf(await read(reversal.id), 20_000_000).indicator?.id).toBe(
          catalogues.supplierPayments.id,
        );
      },
    );

    it('follows the pair at its place while two alike report the same (M-18)', async () => {
      const original = await postEntry(twoPayments(), { inputMode: Pair });
      const reversal = await reverse(original);
      await amendAs(reversal, {
        lines: sentBack(reversal).lines.map((line) =>
          line.pairNo === 1 ? withAmount(line, 15_000_000) : line,
        ),
      });

      expect((await choose(original.cashFlowLines[1], catalogues.otherPayments.id)).status).toBe(
        200,
      );

      expect(cashLineOf(await read(reversal.id), 20_000_000).indicator?.id).toBe(
        catalogues.otherPayments.id,
      );
    });

    it.each<[string, IJournalEntryInput['inputMode'], 0 | 1]>([
      ['the first pair', Pair, 0],
      ['the second pair', Pair, 1],
      ['the first bank line', Line, 0],
      ['the second bank line', Line, 1],
    ])(
      'follows the payment it takes back, and it alone, once %s of two alike is taken away (M-18)',
      async (_what, inputMode, gone) => {
        const { payable } = books.accounts;
        const [debt, money] = paymentLines(books);
        if (debt === undefined || money === undefined) throw new Error('A payment has two lines');
        // By pairs, or one debt paid from the bank twice.
        const lines =
          inputMode === Pair ? twoPayments() : [withAmount(debt, 40_000_000), money, money];
        const original = await postEntry(lines, { inputMode });
        const reversal = await reverse(original);
        const sent = sentBack(reversal).lines;
        const goneId = sent.filter(({ accountId }) => accountId !== payable.id)[gone]?.id;
        const left =
          inputMode === Pair
            ? sent
                .filter(({ pairNo }) => pairNo !== gone + 1)
                .map((line) => ({ ...line, pairNo: 1 }))
            : sent
                .filter(({ id }) => id !== goneId)
                .map((line) =>
                  line.accountId === payable.id ? withAmount(line, 20_000_000) : line,
                );
        await amendAs(reversal, { lines: left });
        const indicatorOfReversal = async () =>
          (await read(reversal.id)).cashFlowLines.map(({ indicator }) => indicator?.id ?? null);

        const notItsOwn = await choose(original.cashFlowLines[gone], catalogues.otherPayments.id);
        expect(notItsOwn.status).toBe(200);
        expect(await indicatorOfReversal()).toEqual([catalogues.supplierPayments.id]);

        const itsOwn = await choose(original.cashFlowLines[1 - gone], null);
        expect(itsOwn.status).toBe(200);
        expect(await indicatorOfReversal()).toEqual([null]);
      },
    );

    it('keeps the groups of its original whole, though the mapping would cut them by now (M-18)', async () => {
      const { expense, vat, payable, bank } = books.accounts;
      const { supplierPayments, otherPayments } = catalogues;
      const original = await postEntry([
        lineOf(expense, { debit: 10_000_000 }),
        lineOf(vat, { debit: 1_000_000 }),
        lineOf(payable, { debit: 20_000_000 }, { partnerId: books.partners.minhAn.id }),
        lineOf(bank, { credit: 31_000_000 }, { fundSourceId: books.vietcombankId }),
      ]);
      const reversal = await reverse(original);
      await app.prisma.cashFlowMapping.create({
        data: {
          direction: 'OUTFLOW',
          contraAccountId: vat.id,
          reportLineId: supplierPayments.id,
        },
      });
      const cashLinesOf = ({ cashFlowLines }: IJournalEntry) =>
        cashFlowLines.map(({ amount, indicator }) => [amount, indicator?.id ?? null]);

      const { entry } = await amendAs(reversal, {
        lines: reversal.lines
          .map(sentLineOf)
          .map((line) => (line.accountId === payable.id ? withAmount(line, 15_000_000) : line))
          .map((line) => (line.accountId === bank.id ? withAmount(line, 26_000_000) : line)),
      });

      // The 11.000.000 of its original in one piece, which goes on taking it back.
      expect(cashLinesOf(entry)).toEqual([
        [11_000_000, null],
        [15_000_000, supplierPayments.id],
      ]);
      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);
      expect(cashLinesOf(await read(reversal.id))).toEqual([
        [11_000_000, otherPayments.id],
        [15_000_000, supplierPayments.id],
      ]);
    });

    /** Nợ 331 Minh An 20.000.000, Nợ 331 Sông Hồng 30.000.000 / Có 112. */
    const twoSuppliers = (): IJournalEntryLineInput[] => {
      const { payable, bank } = books.accounts;
      const { minhAn, songHong } = books.partners;
      return [
        lineOf(payable, { debit: 20_000_000 }, { partnerId: minhAn.id }),
        lineOf(payable, { debit: 30_000_000 }, { partnerId: songHong.id }),
        lineOf(bank, { credit: 50_000_000 }, { fundSourceId: books.vietcombankId }),
      ];
    };

    it('takes each payment back from the line of B03 it went to, both partners corrected (QT-78 f)', async () => {
      const { minhAn, songHong } = books.partners;
      const { supplierPayments, otherPayments } = catalogues;
      const { id } = await postEntry(twoSuppliers());
      // As the books have it from before QT-78 b: a cash line for each partner.
      await cutByPartner(app, await read(id));
      const original = await read(id);
      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);
      const reversal = await reverse(await read(original.id));
      const corrected = new Map([
        [minhAn.id, await addSupplier(app, corrector, 'DT00301', 'Công ty An Phát')],
        [songHong.id, await addSupplier(app, corrector, 'DT00302', 'Công ty Thăng Long')],
      ]);

      const { entry } = await amendAs(reversal, {
        lines: sentBack(reversal).lines.map((line) => ({
          ...line,
          partnerId: corrected.get(line.partnerId ?? '')?.id ?? null,
        })),
      });

      expect(entry.cashFlowLines).toMatchObject([
        { amount: 20_000_000, indicator: { id: otherPayments.id } },
        { amount: 30_000_000, indicator: { id: supplierPayments.id } },
      ]);
    });

    it('goes on with its original, a partner corrected on it alone, and keeps the one it has (M-18)', async () => {
      const { minhAn, songHong } = books.partners;
      const { otherPayments } = catalogues;
      const original = await postEntry(paymentLines(books));
      const reversal = await reverse(original);

      const { entry } = await amendAs(reversal, {
        lines: sentBack(reversal).lines.map((line) =>
          line.partnerId === null ? line : { ...line, partnerId: songHong.id },
        ),
      });
      const [own] = entry.cashFlowLines;
      const refused = await choose(own, otherPayments.id);
      expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.CashFlowEntryIsReversal]);
      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);

      expect((await read(reversal.id)).cashFlowLines).toMatchObject([
        { id: own?.id, amount: 20_000_000, indicator: { id: otherPayments.id } },
      ]);
      const partners = await app.prisma.cashFlowLine.findMany({
        where: { journalEntryId: { in: [original.id, reversal.id] } },
        orderBy: { direction: 'asc' },
        select: { direction: true, contraPartnerId: true },
      });
      expect(partners).toEqual([
        { direction: ECashFlowDirection.In, contraPartnerId: songHong.id },
        { direction: ECashFlowDirection.Out, contraPartnerId: minhAn.id },
      ]);
    });

    it('takes back the cash line of several partners whole, and puts new money beside it (QT-78 f)', async () => {
      const { payable, bank } = books.accounts;
      const { supplierPayments, otherPayments } = catalogues;
      const original = await postEntry(twoSuppliers());
      const [whole] = original.cashFlowLines;
      expect(original.cashFlowLines).toMatchObject([{ amount: 50_000_000 }]);
      expect((await choose(whole, otherPayments.id)).status).toBe(200);
      const reversal = await reverse(await read(original.id));
      const cashLinesOf = ({ cashFlowLines }: IJournalEntry) =>
        cashFlowLines.map(({ amount, indicator }) => [amount, indicator?.id ?? null]);
      expect(cashLinesOf(reversal)).toEqual([[50_000_000, otherPayments.id]]);

      const more = lineOf(payable, { credit: 7_000_000 }, { partnerId: books.partners.minhAn.id });
      const { entry } = await amendAs(reversal, {
        lines: [
          more,
          ...sentBack(reversal).lines.map((line) =>
            line.accountId === bank.id ? withAmount(line, 57_000_000) : line,
          ),
        ],
      });

      expect(cashLinesOf(entry)).toEqual([
        [7_000_000, supplierPayments.id],
        [50_000_000, otherPayments.id],
      ]);
      // Its lines have other numbers by now than those of its original: it follows all the same.
      const [chosen] = (await read(original.id)).cashFlowLines;
      expect((await choose(chosen, null)).status).toBe(200);
      const followed = await read(reversal.id);
      expect(cashLinesOf(followed)).toEqual([
        [7_000_000, supplierPayments.id],
        [50_000_000, null],
      ]);
      const described = await amendAs(followed, { description: 'Đảo ủy nhiệm chi' });
      expect(described.entry.cashFlowLines).toEqual(followed.cashFlowLines);
      // The money of its own changed once more, then taken away.
      const sent = sentBack(described.entry).lines;
      const linesOf = (own: number) =>
        sent.flatMap((line) => {
          if (line.accountId === bank.id) return [withAmount(line, 50_000_000 + own)];
          if (line.credit !== 7_000_000) return [line];
          return own === 0 ? [] : [withAmount(line, own)];
        });
      const changed = await amendAs(described.entry, { lines: linesOf(8_000_000) });
      expect(cashLinesOf(changed.entry)).toEqual([
        [8_000_000, supplierPayments.id],
        [50_000_000, null],
      ]);
      const left = await amendAs(changed.entry, { lines: linesOf(0) });
      expect(cashLinesOf(left.entry)).toEqual([[50_000_000, null]]);
      expect((await choose(chosen, supplierPayments.id)).status).toBe(409);
      const [asked] = (await read(original.id)).cashFlowLines;
      expect((await choose(asked, supplierPayments.id)).status).toBe(200);
      expect(cashLinesOf(await read(reversal.id))).toEqual([[50_000_000, supplierPayments.id]]);
    });

    it('keeps new money apart, though every line is to one supplier, amended once more (QT-78 f)', async () => {
      const { payable, bank } = books.accounts;
      const { minhAn } = books.partners;
      const { supplierPayments, otherPayments } = catalogues;
      const original = await postEntry(
        twoSuppliers().map((line) =>
          line.partnerId === null ? line : { ...line, partnerId: minhAn.id },
        ),
      );
      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);
      let entry = await reverse(await read(original.id));

      // The first line duplicated, which numbers the second one again, then the copy changed.
      for (const own of [7_000_000, 8_000_000]) {
        const [first, ...others] = sentBack(entry).lines.filter(
          ({ id }) => id !== entry.lines.find(({ credit }) => credit === 7_000_000)?.id,
        );
        if (first === undefined) throw new Error('No lines');
        const copy = lineOf(payable, { credit: own }, { partnerId: minhAn.id });
        const known = entry.lines.find(({ credit }) => credit === 7_000_000);
        ({ entry } = await amendAs(entry, {
          lines: [first, { ...copy, id: known?.id }, ...others].map((line) =>
            line.accountId === bank.id ? withAmount(line, 50_000_000 + own) : line,
          ),
        }));

        expect(
          entry.cashFlowLines.map(({ amount, indicator, source }) => [
            amount,
            indicator?.id,
            source,
          ]),
        ).toEqual([
          [50_000_000, otherPayments.id, ECashFlowIndicatorSource.Accountant],
          [own, supplierPayments.id, ECashFlowIndicatorSource.Auto],
        ]);
      }
    });

    it('is one cash line again, and goes on with its original, once a partner is put back (QT-78 b, f)', async () => {
      const { songHong } = books.partners;
      const { otherPayments } = catalogues;
      const inGroup = await addSupplier(app, corrector, 'DT00301', 'Công ty Mindra Đà Nẵng');
      await tieToCompany(app, inGroup);
      const original = await postEntry(twoSuppliers());
      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);
      const reversal = await reverse(await read(original.id));
      const correct = (entry: IJournalEntry, partner: string, another: string) =>
        amendAs(entry, {
          lines: sentBack(entry).lines.map((line) =>
            line.partnerId === partner ? { ...line, partnerId: another } : line,
          ),
        });
      const cashLinesOf = ({ cashFlowLines }: IJournalEntry) =>
        cashFlowLines.map(({ amount, indicator }) => [amount, indicator?.id ?? null]);

      const { entry: apart } = await correct(reversal, songHong.id, inGroup.id);
      expect(cashLinesOf(apart)).toEqual([
        [20_000_000, otherPayments.id],
        [30_000_000, otherPayments.id],
      ]);
      const { entry: whole } = await correct(apart, inGroup.id, songHong.id);

      expect(cashLinesOf(whole)).toEqual([[50_000_000, otherPayments.id]]);
      const [asked] = (await read(original.id)).cashFlowLines;
      expect((await choose(asked, null)).status).toBe(200);
      expect(cashLinesOf(await read(reversal.id))).toEqual([[50_000_000, null]]);
    });

    it('says of a cash line cut in two by the mark why its original went there, whatever the mapping says by now', async () => {
      const { payable } = books.accounts;
      const { supplierPayments } = catalogues;
      const inGroup = await addSupplier(app, corrector, 'DT00301', 'Công ty Mindra Đà Nẵng');
      await tieToCompany(app, inGroup);
      const reversal = await reverse(await postEntry(twoSuppliers()));
      await app.prisma.cashFlowMapping.deleteMany({ where: { contraAccountId: payable.id } });

      const { entry } = await amendAs(reversal, {
        lines: sentBack(reversal).lines.map((line) =>
          line.partnerId === books.partners.songHong.id ? { ...line, partnerId: inGroup.id } : line,
        ),
      });

      const told = await Promise.all(
        entry.cashFlowLines.map(async ({ id }) => {
          const reply = await app.api.get(`/cash-flow-lines/${id}`, corrector);
          return cashFlowLineDetailSchema.parse(reply.data);
        }),
      );
      const assignment = {
        indicator: { id: supplierPayments.id },
        basis: ECashFlowAssignmentBasis.Mapping,
        mappingLabels: [expect.stringMatching(/^331 – /)],
      };
      expect(told).toMatchObject([
        { amount: 20_000_000, isInternal: false, assignment },
        { amount: 30_000_000, isInternal: true, assignment },
      ]);
    });

    it('does not follow its original with new money alike, on the lines the original has (M-18)', async () => {
      const { supplierPayments, otherPayments } = catalogues;
      const inPair = (pairNo: number, lines: readonly IJournalEntryLineInput[]) =>
        lines.map((line) => ({ ...line, pairNo }));
      const original = await postEntry(inPair(1, paymentLines(books)), { inputMode: Pair });
      const reversal = await reverse(original);
      const lines = reversal.lines.map(sentLineOf);
      const added = lines.map((line) => ({ ...line, id: undefined }));
      const { entry } = await amendAs(reversal, {
        lines: [...inPair(1, added), ...inPair(2, lines)],
      });

      expect((await choose(original.cashFlowLines[0], otherPayments.id)).status).toBe(200);

      const kept = reversal.cashFlowLines[0]?.id;
      const now = (await read(reversal.id)).cashFlowLines;
      expect(now.map(({ id }) => id)).toEqual(entry.cashFlowLines.map(({ id }) => id));
      expect(now).toMatchObject([
        { amount: 20_000_000, indicator: { id: supplierPayments.id } },
        { id: kept, amount: 20_000_000, indicator: { id: otherPayments.id } },
      ]);
    });

    it('takes two payments alike back each from the line of B03 it went to, their lines trading places (QT-78 f)', async () => {
      const { payable, bank } = books.accounts;
      const { minhAn, songHong } = books.partners;
      const { supplierPayments, otherPayments } = catalogues;
      const anPhat = await addSupplier(app, corrector, 'DT00301', 'Công ty An Phát');
      const thangLong = await addSupplier(app, corrector, 'DT00302', 'Công ty Thăng Long');
      await tieToCompany(app, anPhat);
      await tieToCompany(app, thangLong);
      const original = await postEntry([
        lineOf(payable, { debit: 20_000_000 }, { partnerId: minhAn.id }),
        lineOf(payable, { debit: 20_000_000 }, { partnerId: anPhat.id }),
        lineOf(bank, { credit: 40_000_000 }, { fundSourceId: books.vietcombankId }),
      ]);
      expect((await choose(original.cashFlowLines[1], otherPayments.id)).status).toBe(200);
      const reversal = await reverse(await read(original.id));
      const corrected = new Map([
        [minhAn.id, songHong.id],
        [anPhat.id, thangLong.id],
      ]);
      const givenBack = new Map([...corrected].map(([partner, another]) => [another, partner]));
      const linesTo = (partners: ReadonlyMap<string, string>, entry: IJournalEntry) =>
        sentBack(entry).lines.map((line) => ({
          ...line,
          partnerId: partners.get(line.partnerId ?? '') ?? null,
        }));
      const cashLinesOf = () =>
        app.prisma.cashFlowLine.findMany({
          where: { journalEntryId: reversal.id },
          orderBy: { groupNo: 'asc' },
          select: { id: true, contraPartnerId: true, indicatorId: true },
        });

      const lines = linesTo(corrected, reversal);
      const { entry } = await amendAs(reversal, {
        lines: [...lines.slice(1, 2), ...lines.slice(0, 1), ...lines.slice(2)],
      });

      const takenBack = await cashLinesOf();
      expect(takenBack).toMatchObject([
        { contraPartnerId: thangLong.id, indicatorId: otherPayments.id },
        { contraPartnerId: songHong.id, indicatorId: supplierPayments.id },
      ]);
      // They are cut from other lines by now than those of the original.
      await amendAs(entry, { lines: linesTo(givenBack, entry) });
      expect(await cashLinesOf()).toEqual(
        takenBack.map((line) => ({
          ...line,
          contraPartnerId: givenBack.get(line.contraPartnerId ?? ''),
        })),
      );
    });

    it('follows the lines of its original changed together (route 6.4), each its own', async () => {
      const original = await postEntry(twoPayments(), { inputMode: Pair });
      const reversal = await reverse(original);
      const { entry } = await amendAs(reversal, {
        lines: sentBack(reversal).lines.map((line) =>
          line.pairNo === 1 ? withAmount(line, 15_000_000) : line,
        ),
      });
      const items = [...original.cashFlowLines, ...entry.cashFlowLines].map(({ id, version }) => ({
        id,
        version,
      }));

      const reply = await app.api.post('/cash-flow-lines/bulk-assign', {
        token: corrector.token,
        companyId: corrector.companyId,
        body: {
          classification: ECashFlowClassification.Classified,
          indicatorId: catalogues.otherPayments.id,
          reason: null,
          items,
        },
      });

      expect(reply.status).toBe(200);
      const result = bulkAssignResultSchema.parse(reply.data);
      const [own, mirrored] = [15_000_000, 20_000_000].map(
        (amount) => cashLineOf(entry, amount).id,
      );
      expect(result.updated.map(({ id }) => id).sort()).toEqual(
        [...original.cashFlowLines.map(({ id }) => id), own].sort(),
      );
      expect(result.skipped).toMatchObject([
        { id: mirrored, reason: ECashFlowSkipReason.EntryIsReversal },
      ]);
      expect((await read(reversal.id)).cashFlowLines).toMatchObject([
        { indicator: { id: catalogues.otherPayments.id } },
        { indicator: { id: catalogues.otherPayments.id } },
      ]);
    });

    it('moves no earlier than its original, and its document date with it (4e)', async () => {
      const original = await postEntry(consultingLines(books));
      const reversal = await reverse(original);

      expect(await issuesOf(reversal, { postingDate: '2027-01-11' })).toEqual([
        {
          code: EJournalBlockerCode.ReversalDateBeforeOriginal,
          severity: 'ERROR',
          field: 'postingDate',
          params: { originalDate: '2027-01-12' },
        },
      ]);

      const moved = await amendAs(reversal, {
        postingDate: '2027-02-10',
        documentDate: '2027-02-01',
      });
      expect(moved.entry).toMatchObject({
        postingDate: '2027-02-10',
        documentDate: '2027-02-10',
        documentNumber: reversal.documentNumber,
      });
      expect(await read(original.id)).toMatchObject({
        status: EJournalEntryStatus.Reversed,
        version: original.version + 1,
      });
    });

    it('stands on an account of the level "Chặn", as it was made (QT-68)', async () => {
      const reversal = await reverse(await postEntry(paymentLines(books)));
      await app.prisma.account.update({
        where: { id: books.accounts.bank.id },
        data: { manualControlLevel: 'BLOCKED' },
      });

      const { entry } = await amendAs(reversal, { description: 'Đảo ủy nhiệm chi' });

      expect(entry.description).toBe('Đảo ủy nhiệm chi');
    });

    it('keeps a due date its original had, already past; one typed now is held to the document date (9j)', async () => {
      const lines = consultingLines(books).map((line) =>
        line.credit === 0 ? line : { ...line, dueDate: '2027-01-15' },
      );
      const reversal = await reverse(await postEntry(lines));

      const { entry } = await amendAs(reversal, { description: 'Đảo chi phí tư vấn' });

      expect(entry.lines.map(({ dueDate }) => dueDate)).toEqual([null, null, '2027-01-15']);
      const typed = entry.lines
        .map(sentLineOf)
        .map((line) => (line.dueDate === null ? line : { ...line, dueDate: '2027-01-20' }));
      expect(await issuesOf(entry, { lines: typed })).toEqual([
        expect.objectContaining({
          code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
          lineNo: 3,
          field: 'dueDate',
        }),
      ]);
    });
  });

  describe('cancelled', () => {
    it('gives the entry it turned around back to the books, to be reversed once more', async () => {
      const original = await postEntry(paymentLines(books));
      const reversal = await reverse(original);
      const seq = await lastLogged();
      const seen = await app.prisma.postingSuggestionStat.count();
      expect(seen).toBe(0);
      const paid = await cashMovesOf(books.january.id);
      expect(paid).toEqual([
        {
          entryId: original.id,
          direction: ECashFlowDirection.Out,
          amount: 20_000_000,
          indicatorId: catalogues.supplierPayments.id,
        },
      ]);
      expect(await cashMovesOf(books.february.id)).toMatchObject([{ entryId: reversal.id }]);

      const reply = await cancel(reversal);

      expect(reply.status).toBe(200);
      expect(journalEntryDetailSchema.parse(reply.data)).toMatchObject({
        status: EJournalEntryStatus.Cancelled,
        cancelReason: 'Đảo nhầm bút toán',
      });
      expect(await balancesOf(books.accounts.bank.id)).toEqual([
        { periodId: books.january.id, debit: dong(0), credit: dong(20_000_000) },
        { periodId: books.february.id, debit: dong(0), credit: dong(0) },
      ]);
      expect(await cashMovesOf(books.january.id)).toEqual(paid);
      expect(await cashMovesOf(books.february.id)).toEqual([]);
      // Its pair of accounts counts for the suggestions again (QT-43 b).
      expect(
        await app.prisma.postingSuggestionStat.findMany({ select: { useCount: true } }),
      ).toEqual([{ useCount: 1 }]);
      const restored = await read(original.id);
      expect(restored).toMatchObject({
        status: EJournalEntryStatus.Posted,
        version: original.version + 2,
        revisionCount: 0,
      });
      expect(restored.allowedActions).toEqual(
        expect.arrayContaining([
          EJournalEntryAction.Amend,
          EJournalEntryAction.Cancel,
          EJournalEntryAction.Reverse,
        ]),
      );
      expect(await readLogAfter(seq)).toMatchObject([
        {
          action: EAuditAction.Cancel,
          objectType: EAuditObjectType.JournalEntry,
          objectId: reversal.id,
        },
        {
          action: EAuditAction.Update,
          objectType: EAuditObjectType.JournalEntry,
          objectId: original.id,
          before: { status: EJournalEntryStatus.Reversed, version: original.version + 1 },
          after: {
            status: EJournalEntryStatus.Posted,
            reversalEntryId: reversal.id,
            reason: 'Đảo nhầm bút toán',
          },
        },
      ]);
      const history = journalHistorySchema.parse((await g3.history(original.id)).data);
      expect(history.slice(0, 2).map(({ action, actor }) => [action, actor?.id])).toEqual([
        [EJournalHistoryAction.CancelReversal, corrector.userId],
        [EJournalHistoryAction.Reverse, corrector.userId],
      ]);

      const second = await reverse(restored);

      expect(second).toMatchObject({
        kind: EJournalEntryKind.Reversal,
        entryNumber: 'BT-2027-00003',
        documentNumber: 'PKT-2027-00003',
      });
      expect(await read(original.id)).toMatchObject({
        status: EJournalEntryStatus.Reversed,
        related: [
          {
            relation: EJournalEntryRelation.Reversal,
            id: reversal.id,
            status: EJournalEntryStatus.Cancelled,
          },
          {
            relation: EJournalEntryRelation.Reversal,
            id: second.id,
            status: EJournalEntryStatus.Posted,
          },
        ],
      });
      // The night finds every balance and every checksum as it should be.
      await runNight(app, nightOf(28));
      const integrity = await reconciliationApi(app, corrector).readIntegrity();
      const { lastRun, openIncidents } = integritySchema.parse(integrity.data);
      expect([lastRun === null, openIncidents]).toEqual([false, []]);
    });

    it('does not mind the locked period of the entry it gives back, but its own', async () => {
      const original = await postEntry(consultingLines(books));
      const reversal = await reverse(original);
      await lockPeriod(books.february.id);

      const locked = await cancel(reversal);

      expect([locked.status, locked.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
      expect(issuesRefusalSchema.parse(locked.body).details).toMatchObject([
        { code: EJournalBlockerCode.PeriodLocked, params: { period: '2027-02' } },
      ]);
      await app.prisma.accountingPeriod.update({
        where: { id: books.february.id },
        data: { status: 'OPEN' },
      });
      await lockPeriod(books.january.id);
      expect((await cancel(reversal)).status).toBe(200);
      expect((await read(original.id)).status).toBe(EJournalEntryStatus.Posted);
    });

    it('stays while another entry has the number typed on its original', async () => {
      const typed = {
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'UNC-0125',
      };
      const original = await postEntry(paymentLines(books), typed);
      const reversal = await reverse(original);
      const again = await postEntry(paymentLines(books), typed);
      const taken = {
        allowed: false,
        blockers: [
          {
            code: EJournalBlockerCode.OriginalNumberTaken,
            severity: 'ERROR',
            params: {
              documentNumber: 'UNC-0125',
              entryNumber: original.entryNumber,
              holderNumber: again.entryNumber,
            },
          },
        ],
      };

      const check = amendCheckSchema.parse((await g3.check(reversal.id)).data);
      const refused = await cancel(reversal);

      expect(check).toMatchObject({ amend: { allowed: true, blockers: [] }, cancel: taken });
      expect([refused.status, refused.code]).toEqual([409, EApiErrorCode.JournalEntryAmendBlocked]);
      expect(issuesRefusalSchema.parse(refused.body).details).toEqual(taken.blockers);
      expect((await read(original.id)).status).toBe(EJournalEntryStatus.Reversed);

      expect((await cancel(again)).status).toBe(200);
      expect((await cancel(reversal)).status).toBe(200);
      expect(await read(original.id)).toMatchObject({
        status: EJournalEntryStatus.Posted,
        documentNumber: 'UNC-0125',
      });
    });

    it('leaves the number typed on its original to one entry, whichever comes first', async () => {
      const typed = {
        documentNumberSource: EDocumentNumberSource.Manual,
        documentNumber: 'UNC-0125',
      };
      const original = await postEntry(paymentLines(books), typed);
      const reversal = await reverse(original);
      const postAgain = () =>
        api.create({ ...entryOf(books, paymentLines(books), typed), post: true });

      const [posted, refused] = await runInOrder(app, holdLedger, postAgain, () =>
        cancel(reversal),
      );
      expect(posted.status).toBe(201);
      const { entry: holder } = savedJournalEntrySchema.parse(posted.data);
      expect(holder.status).toBe(EJournalEntryStatus.Posted);
      expect(refused.status).toBe(409);
      expect(issuesRefusalSchema.parse(refused.body).details).toMatchObject([
        { code: EJournalBlockerCode.OriginalNumberTaken },
      ]);

      expect((await cancel(holder)).status).toBe(200);
      const [given, late] = await runInOrder(app, holdLedger, () => cancel(reversal), postAgain);
      expect(given.status).toBe(200);
      expect(savedJournalEntrySchema.parse(late.data)).toMatchObject({
        entry: { status: EJournalEntryStatus.Draft },
        postResult: {
          posted: false,
          issues: [{ code: EJournalIssueCode.DocumentNumberDuplicate }],
        },
      });
    });

    it('is told, with who did it and by which role, to a page opened before the reversal', async () => {
      const original = await postEntry(consultingLines(books));
      const reversal = await reverse(original);
      const other = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, [AmendPosted]);

      const reply = await correctionsApi(app.api, other).cancel(reversal.id, {
        version: reversal.version,
        reason: 'Đảo nhầm bút toán',
      });
      const stale = await cancel(original);

      expect([reply.status, stale.status]).toEqual([200, 409]);
      expect(mentionsSchema.parse(stale.body)).toMatchObject(
        await readChangeByOther(app, original.id, CompanyRole.ACCOUNTANT),
      );
    });

    it('happens once when two people ask at once, the second told who was first', async () => {
      const original = await postEntry(consultingLines(books));
      const reversal = await reverse(original);
      const other = await registerClerk(app, books.company, CompanyRole.ACCOUNTANT, [AmendPosted]);
      const body = { version: reversal.version, reason: 'Đảo nhầm bút toán' };

      const [first, second] = await runInOrder(
        app,
        holdLedger,
        () => g3.cancel(reversal.id, body),
        () => correctionsApi(app.api, other).cancel(reversal.id, body),
      );

      expect([first.status, second.status]).toEqual([200, 409]);
      expect(mentionsSchema.parse(second.body)).toMatchObject(
        await readChangeByOther(app, reversal.id, CompanyRole.CHIEF_ACCOUNTANT),
      );
      expect(await read(original.id)).toMatchObject({
        status: EJournalEntryStatus.Posted,
        version: original.version + 2,
      });
    });
  });
});
