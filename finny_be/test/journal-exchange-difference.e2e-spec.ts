import {
  EApiErrorCode,
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  EExchangeRateType,
  EJournalIssueCode,
  EJournalLineDimension,
  EPermissionAction,
  ICashFlowLinePreview,
  IJournalEntry,
  IJournalEntryInput,
  IJournalEntryLineInput,
} from '@finny/shared';
import { Account, CompanyRole } from '@prisma/client';
import { ITestApp, startApp } from './support/app';
import { cashFlowLineDetailSchema } from './support/cash-flow-schemas';
import { resetDatabase } from './support/database';
import { IDollarBank, openDollarBank } from './support/dollar-bank';
import {
  addJournalCatalogues,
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
  amendedOf,
  amendedSchema,
  correctionsApi,
  reversalOf,
  reversedSchema,
} from './support/journal-corrections';
import { bookRateSchema } from './support/journal-read-schemas';
import { journalEntryPreviewSchema, savedJournalEntrySchema } from './support/journal-schemas';
import { seedCatalogs } from './support/seed-catalogs';

const { View, Create, Update, Delete, Post, AmendPosted } = EPermissionAction;
const { Actual } = EExchangeRateType;
const { In, Out } = ECashFlowDirection;
const { Excluded } = ECashFlowClassification;

type TSide = { debit: number } | { credit: number };

/**
 * "Bút toán đánh giá lại ngoại tệ" (QT-15 h) and "Chỉ tiêu khi bút toán ngoại tệ có chênh lệch tỷ
 * giá" (QT-78 b, c): what the difference between two rates does to an entry and to its cash lines,
 * on the chart of accounts and the mapping Finny comes with.
 */
describe('Journal entries: exchange differences (e2e)', () => {
  let app: ITestApp;
  let catalogues: IJournalCatalogues;
  let books: IJournalBooks;
  let clerk: IClerk;
  let api: ReturnType<typeof journalApi>;
  let corrections: ReturnType<typeof correctionsApi>;
  let dollars: IDollarBank;
  let accounts: Map<string, Account>;

  const accountOf = (code: string): Account => {
    const account = accounts.get(code);
    if (account === undefined) {
      throw new Error(`The chart has no account ${code}`);
    }
    return account;
  };
  const as = () => ({ token: clerk.token, companyId: clerk.companyId });

  /** A line of `code`; `foreignAmount` only where the account follows the currency. */
  const on = (code: string, side: TSide, foreignAmount?: string): IJournalEntryLineInput => {
    const account = accountOf(code);
    const fundSourceId = { 1121: books.vietcombankId, 1122: dollars.fundSourceId }[code] ?? null;
    return lineOf(account, side, {
      fundSourceId,
      partnerId: account.tracksPartner ? books.partners.songHong.id : null,
      ...(foreignAmount === undefined ? {} : { foreignAmount, rateType: Actual }),
    });
  };
  const inDollars = (
    lines: IJournalEntryLineInput[],
    over: Partial<IJournalEntryInput> = {},
  ): IJournalEntryInput => entryOf(books, lines, { currencyCode: 'USD', ...over });

  const save = async (body: IJournalEntryInput) => {
    const reply = await api.create({ ...body, post: true });
    expect([reply.status, reply.body]).toEqual([201, reply.body]);
    return savedJournalEntrySchema.parse(reply.data);
  };
  const post = async (body: IJournalEntryInput): Promise<IJournalEntry> => {
    const { entry, postResult } = await save(body);
    expect(postResult).toEqual({ posted: true, code: null, issues: [] });
    return entry;
  };

  /** What Vietcombank USD holds at the end of February: dollars and dong. */
  const readBalances = async () => {
    const reply = await app.api.get(
      `/journal-entries/book-rate?fundSourceId=${dollars.fundSourceId}&postingDate=2027-02-28`,
      as(),
    );
    expect(reply.status).toBe(200);
    const { foreignBalance, balance } = bookRateSchema.parse(reply.data);
    return [foreignBalance, balance];
  };

  /** Direction, amount, contra accounts, then the line of B03 or why there is none. */
  const flowsOf = ({ cashFlowLines }: { cashFlowLines: readonly ICashFlowLinePreview[] }) =>
    cashFlowLines.map(({ direction, amount, contraAccountText, classification, indicator }) => [
      direction,
      amount,
      contraAccountText,
      indicator?.code ?? classification,
    ]);

  /** Money kept in dollars is worth `dong` more than the books say. */
  const revaluation = (dong: number) =>
    inDollars([on('1122', { debit: dong }, '0'), on('515', { credit: dong })]);
  /** A supplier is paid 1.000 USD at a rate above the one owed. */
  const supplierPayment = () =>
    inDollars([
      on('331', { debit: 25_000_000 }, '1000'),
      on('635', { debit: 300_000 }),
      on('1122', { credit: 25_300_000 }, '1000'),
    ]);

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
    corrections = correctionsApi(app.api, clerk);
    dollars = await openDollarBank(app, {
      companyId: books.company.id,
      bankId: catalogues.bankId,
      custodianUserId: clerk.userId,
    });
    // The rest of the chart, and the whole mapping: the row the books come with makes room for it.
    await app.prisma.cashFlowMapping.deleteMany();
    seedCatalogs();
    await app.prisma.account.update({
      where: { id: books.accounts.payable.id },
      data: { tracksForeignCurrency: true },
    });
    // Opened before the rest, 1122 has no parent yet: the mapping has its row on 112.
    await app.prisma.account.update({
      where: { id: dollars.account.id },
      data: { parentId: books.accounts.bank.id, level: 2 },
    });
    const chart = await app.prisma.account.findMany();
    accounts = new Map(chart.map((account) => [account.code, account]));
    await app.prisma.cashSource.update({
      where: { id: books.vietcombankId },
      data: { accountId: accountOf('1121').id },
    });
  });

  afterAll(async () => {
    await resetDatabase(app.prisma);
    await dropJournalCatalogues(app, catalogues);
    await app.close();
  });

  describe('QT-15 h: a revaluation moves dong alone', () => {
    it('S6 posts with a foreign amount of 0 or none, and leaves a spent source at nothing', async () => {
      await post(
        inDollars([
          on('1122', { debit: 25_400_000 }, '1000'),
          on('331', { credit: 25_400_000 }, '1000'),
        ]),
      );

      const gain = await post(revaluation(1_200_000));
      expect(gain.lines.map(({ lineExchangeRate }) => lineExchangeRate)).toEqual([null, null]);
      expect(flowsOf(gain)).toEqual([[In, 1_200_000, '515', '61']]);
      expect(await readBalances()).toEqual(['1000.00', 26_600_000]);

      await post(
        inDollars([
          on('331', { debit: 26_588_000 }, '1000'),
          on('1122', { credit: 26_588_000 }, '1000'),
        ]),
      );
      expect(await readBalances()).toEqual(['0.00', 12_000]);

      const oddDong = await post(
        inDollars([on('635', { debit: 12_000 }), on('1122', { credit: 12_000 })]),
      );
      expect(flowsOf(oddDong)).toEqual([[Out, 12_000, '635', '61']]);
      expect(await readBalances()).toEqual(['0.00', 0]);
    });

    it.each<[string, () => IJournalEntryLineInput[], number]>([
      [
        'an account that is no part of it',
        () => [
          on('1122', { debit: 1_200_000 }, '0'),
          on('515', { credit: 1_000_000 }),
          on('5111', { credit: 200_000 }),
        ],
        1,
      ],
      [
        'a line that moves dollars',
        () => [
          on('1122', { debit: 1_200_000 }, '0'),
          on('331', { debit: 1_000_000 }, '40'),
          on('515', { credit: 2_200_000 }),
        ],
        1,
      ],
      [
        '4131, which the difference no longer goes through',
        () => [on('4131', { debit: 1_200_000 }), on('1122', { credit: 1_200_000 })],
        2,
      ],
    ])('6c asks for the foreign amount beside %s', async (_case, lines, lineNo) => {
      const { postResult } = await save(inDollars(lines()));

      expect(postResult).toMatchObject({
        posted: false,
        code: EApiErrorCode.JournalEntryPostBlocked,
      });
      expect(
        postResult?.issues.map(({ code, lineNo: at, field, params }) => [code, at, field, params]),
      ).toContainEqual([
        EJournalIssueCode.LineDimensionRequired,
        lineNo,
        'foreignAmount',
        { dimension: EJournalLineDimension.ForeignAmount, accountCode: '1122' },
      ]);
    });
  });

  describe('QT-78: the line of B03 of each cash line', () => {
    it.each<[string, () => IJournalEntryLineInput[], unknown[][]]>([
      [
        'S7: a supplier paid at a loss',
        () => supplierPayment().lines,
        [[Out, 25_300_000, '331', '02']],
      ],
      ['S7: a balance revalued', () => revaluation(500_000).lines, [[In, 500_000, '515', '61']]],
      [
        'a customer who pays at a gain',
        () => [
          on('1122', { debit: 25_500_000 }, '1000'),
          on('131', { credit: 25_000_000 }, '1000'),
          on('515', { credit: 500_000 }),
        ],
        [[In, 25_500_000, '131', '01']],
      ],
      [
        'a loan paid back with its interest',
        () => [
          on('3411', { debit: 25_000_000 }, '1000'),
          on('635', { debit: 1_250_000 }),
          on('1122', { credit: 26_250_000 }, '1050'),
        ],
        [[Out, 26_250_000, '3411', '34']],
      ],
      [
        'interest received',
        () => [on('1122', { debit: 250_000 }, '10'), on('515', { credit: 250_000 })],
        [[In, 250_000, '515', '27']],
      ],
      [
        'interest paid by itself',
        () => [on('635', { debit: 1_250_000 }), on('1122', { credit: 1_250_000 }, '50')],
        [[Out, 1_250_000, '635', '04']],
      ],
      [
        'dollars sold for dong at a gain',
        () => [
          on('1121', { debit: 25_500_000 }),
          on('1122', { credit: 25_000_000 }, '1000'),
          on('515', { credit: 500_000 }),
        ],
        [
          [In, 25_000_000, '1122', Excluded],
          [In, 500_000, '515', '61'],
          [Out, 25_000_000, '1121', Excluded],
        ],
      ],
    ])('%s', async (_case, lines, expected) => {
      expect(flowsOf(await post(inDollars(lines())))).toEqual(expected);
    });

    it('keeps the interest apart that the mapping has a row for, by its sample transaction', async () => {
      const deposit = await app.prisma.sampleEntry.findFirstOrThrow({ where: { code: 'NV052' } });
      const line = await app.prisma.reportLine.findUniqueOrThrow({
        where: { template_code: { template: 'B03', code: '06' } },
      });
      await app.prisma.cashFlowMapping.create({
        data: {
          direction: 'INFLOW',
          contraAccountId: accountOf('515').id,
          sampleEntryId: deposit.id,
          reportLineId: line.id,
        },
      });
      const lines = [
        on('1122', { debit: 25_250_000 }, '1010'),
        on('131', { credit: 25_000_000 }, '1000'),
        on('515', { credit: 250_000 }),
      ];

      const entry = await post(inDollars(lines, { templateId: deposit.id }));

      expect(flowsOf(entry)).toEqual([
        [In, 25_000_000, '131', '01'],
        [In, 250_000, '515', '06'],
      ]);
    });

    it('names the rule that chose line 61, which no row of the mapping did', async () => {
      const [line] = (await post(revaluation(500_000))).cashFlowLines;

      const reply = await app.api.get(`/cash-flow-lines/${line?.id}`, as());

      expect(cashFlowLineDetailSchema.parse(reply.data).assignment).toMatchObject({
        indicator: { code: '61' },
        basis: ECashFlowAssignmentBasis.ForeignCurrency,
        mappingLabels: [],
      });
    });

    it('is shown before the entry is saved', async () => {
      const reply = await api.validate(supplierPayment());

      expect(reply.status).toBe(200);
      const preview = journalEntryPreviewSchema.parse(reply.data);
      expect(preview.issues).toEqual([]);
      expect(flowsOf(preview)).toEqual([[Out, 25_300_000, '331', '02']]);
    });
  });

  describe('a correction', () => {
    it('keeps line 61 on a revaluation amended, and writes it once however often it is sent', async () => {
      const entry = await post(revaluation(500_000));
      const body = {
        version: entry.version,
        reason: 'Sai số tiền',
        entry: amendedOf(entry, revaluation(700_000).lines),
      };

      const replies = [
        await corrections.amend(entry.id, body),
        await corrections.amend(entry.id, body),
      ];

      expect(replies.map(({ status }) => status)).toEqual([200, 200]);
      const [first, second] = replies.map(({ data }) => amendedSchema.parse(data));
      expect(second).toEqual(first);
      expect(first?.revisionNo).toBe(1);
      expect(flowsOf(first?.entry ?? entry)).toEqual([[In, 700_000, '515', '61']]);
      expect(await readBalances()).toEqual(['0.00', 700_000]);
    });

    it('gives a reversal the lines of the original the other way', async () => {
      const entry = await post(supplierPayment());
      const { id: basisId } = await storeEvidence(app, clerk.companyId, clerk.userId);

      const reply = await corrections.reverse(entry.id, reversalOf(entry, basisId));

      expect(reply.status).toBe(201);
      expect(flowsOf(reversedSchema.parse(reply.data).entry)).toEqual([
        [In, 25_300_000, '331', '02'],
      ]);
      expect(await readBalances()).toEqual(['0.00', 0]);
    });
  });
});
