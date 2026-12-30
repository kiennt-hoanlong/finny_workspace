import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { cashFlowPart, savedCashLine, savedSplit } from '../../testing/cash-flow-group.fixtures';
import { TCashFlowGroupLine } from './cash-flow-line-group';
import {
  applyCashFlowChoices,
  groupCashFlowParts,
  ICashFlowSourceLine,
  IClassifiedCashFlowPart,
  movesSameMoney,
  splitCashFlowParts,
} from './journal-cash-flow.rules';

const line = (
  lineNo: number,
  accountCode: string,
  side: { debit?: number; credit?: number },
  partnerId: string | null = null,
): ICashFlowSourceLine => ({
  lineNo,
  pairNo: null,
  accountId: `acc-${accountCode}`,
  accountCode,
  debit: side.debit ?? 0,
  credit: side.credit ?? 0,
  partnerId,
  isDongAlone: false,
});

describe('movesSameMoney', () => {
  const zero = new Prisma.Decimal(0);
  const amount = new Prisma.Decimal(20_000_000);
  const debit = {
    id: 'line-1',
    pairNo: 1,
    accountId: 'acc-1121',
    debit: amount,
    credit: zero,
    foreignAmount: new Prisma.Decimal(800),
    partnerId: null,
  };
  const credit = {
    ...debit,
    id: 'line-2',
    accountId: 'acc-331',
    debit: zero,
    credit: amount,
    partnerId: 'minh-an',
  };
  const entry = { currencyCode: 'USD', templateId: null, lines: [debit, credit] };

  it('sees no change in what the cash lines are not made of', () => {
    const described = {
      ...entry,
      lines: [
        { ...debit, debit: new Prisma.Decimal('20000000.00'), description: 'Hoàn tiền' },
        { ...credit, foreignAmount: new Prisma.Decimal('801.50') },
      ],
    };
    expect(movesSameMoney(entry, described)).toBe(true);
  });

  it.each([
    ['the amount', { debit: new Prisma.Decimal(25_000_000) }],
    ['the side', { debit: zero, credit: amount }],
    ['the account', { accountId: 'acc-1111' }],
    ['the partner', { partnerId: 'minh-an' }],
    ['the pair', { pairNo: 2 }],
    ['whether dollars move', { foreignAmount: zero }],
    ['the line itself', { id: 'line-9' }],
  ])('sees a change of %s', (_case, change) => {
    expect(movesSameMoney(entry, { ...entry, lines: [{ ...debit, ...change }, credit] })).toBe(
      false,
    );
  });

  it('sees another currency or template, a line more or less, another order', () => {
    expect(movesSameMoney(entry, { ...entry, currencyCode: 'VND' })).toBe(false);
    expect(movesSameMoney(entry, { ...entry, templateId: 'nv-052' })).toBe(false);
    expect(movesSameMoney(entry, { ...entry, lines: [debit] })).toBe(false);
    expect(movesSameMoney({ ...entry, lines: [debit] }, entry)).toBe(false);
    expect(movesSameMoney(entry, { ...entry, lines: [credit, debit] })).toBe(false);
  });
});

describe('splitCashFlowParts (data-design 3.6 step 1)', () => {
  it('gives the money out of a bank line to the contra line (P1-S2)', () => {
    expect(
      splitCashFlowParts([
        line(1, '331', { debit: 20_000_000 }, 'minh-an'),
        line(2, '112', { credit: 20_000_000 }),
      ]),
    ).toEqual([
      {
        cashLineNo: 2,
        direction: ECashFlowDirection.Out,
        contraLineNo: 1,
        contraAccountId: 'acc-331',
        contraAccountCode: '331',
        contraPartnerId: 'minh-an',
        amount: 20_000_000,
      },
    ]);
  });

  it('cuts one cash line by each of its contra lines', () => {
    const parts = splitCashFlowParts([
      line(1, '6427', { debit: 10_000_000 }),
      line(2, '1331', { debit: 1_000_000 }),
      line(3, '1121', { credit: 11_000_000 }),
    ]);
    expect(
      parts.map(({ cashLineNo, contraLineNo, amount }) => [cashLineNo, contraLineNo, amount]),
    ).toEqual([
      [3, 1, 10_000_000],
      [3, 2, 1_000_000],
    ]);
  });

  it('gives a part to each side of a move between two cash accounts', () => {
    const parts = splitCashFlowParts([
      line(1, '1121', { debit: 5 }),
      line(2, '1111', { credit: 5 }),
    ]);
    expect(parts.map(({ cashLineNo, direction }) => [cashLineNo, direction])).toEqual([
      [1, ECashFlowDirection.In],
      [2, ECashFlowDirection.Out],
    ]);
  });

  it('gives nothing to an entry without a cash line', () => {
    expect(
      splitCashFlowParts([line(1, '6427', { debit: 5 }), line(2, '331', { credit: 5 })]),
    ).toEqual([]);
  });
});

describe('groupCashFlowParts (data-design 3.6 step 3)', () => {
  const classified = (contraLineNo: number, code: string, indicatorId: string | null) => ({
    cashLineNo: 3,
    direction: ECashFlowDirection.Out,
    contraLineNo,
    contraAccountId: `acc-${code}`,
    contraAccountCode: code,
    contraPartnerId: null,
    isInternal: false,
    amount: contraLineNo === 1 ? 10_000_000 : 1_000_000,
    classification:
      indicatorId === null
        ? ECashFlowClassification.Unclassified
        : ECashFlowClassification.Classified,
    indicatorId,
    mappingRowId: null,
    mappingLabel: null,
    isByCurrencyRule: false,
  });

  it('makes one cash line of the parts of one indicator (example of 3.6)', () => {
    const [group, ...rest] = groupCashFlowParts([
      classified(1, '6427', 'b03-07'),
      classified(2, '1331', 'b03-07'),
    ]);
    expect(rest).toEqual([]);
    expect(group).toMatchObject({
      cashLineNo: 3,
      groupNo: 1,
      amount: 11_000_000,
      contraAccountIds: ['acc-1331', 'acc-6427'],
      contraAccountText: '1331, 6427',
      source: ECashFlowIndicatorSource.Auto,
    });
  });

  it('numbers the groups of a cash line from 1', () => {
    const groups = groupCashFlowParts([
      classified(1, '6427', 'b03-07'),
      classified(2, '1331', null),
    ]);
    expect(groups.map(({ groupNo, amount }) => [groupNo, amount])).toEqual([
      [1, 10_000_000],
      [2, 1_000_000],
    ]);
  });

  describe('of several partners (QT-78 b)', () => {
    /** Nợ 1388 for each partner, those of the group of companies marked with `*`. */
    const groupsOf = (...partners: string[]) =>
      groupCashFlowParts(
        partners.map((name, index) =>
          cashFlowPart({
            contraLineNo: index + 1,
            contraPartnerId: name.replace('*', ''),
            isInternal: name.startsWith('*'),
          }),
        ),
      ).map(({ groupNo, amount, contraPartnerId, isInternal }) => [
        groupNo,
        amount,
        contraPartnerId,
        isInternal,
      ]);

    it('puts them together, naming none of them', () => {
      expect(groupsOf('minh-an', 'song-hong')).toEqual([[1, 40_000_000, null, false]]);
      expect(groupsOf('minh-an', 'minh-an')).toEqual([[1, 40_000_000, 'minh-an', false]]);
    });

    it('keeps money within the group of companies apart from the rest', () => {
      expect(groupsOf('minh-an', '*hoan-long', 'song-hong')).toEqual([
        [1, 40_000_000, null, false],
        [2, 20_000_000, 'hoan-long', true],
      ]);
    });

    it('names one of several companies of the group, for the mark to be read from', () => {
      expect(groupsOf('*hoan-long', '*mindra')).toEqual([[1, 40_000_000, 'hoan-long', true]]);
    });
  });

  describe('with groups kept from before (QT-78 g)', () => {
    const { Accountant, Auto } = ECashFlowIndicatorSource;
    const expense = cashFlowPart({
      contraAccountId: 'acc-6427',
      contraAccountCode: '6427',
      contraPartnerId: null,
      amount: 10_000_000,
      indicatorId: 'b03-07',
    });
    const tax = {
      ...expense,
      contraLineNo: 2,
      contraAccountId: 'acc-1331',
      contraAccountCode: '1331',
      amount: 1_000_000,
    };
    const keptAs = (...parts: TCashFlowGroupLine[]) => ({
      key: 'line-3:1',
      origin: '3 1',
      sources: [],
      parts,
    });
    /** Both under b03-07 when it was saved. */
    const saved = savedCashLine({ autoIndicatorId: 'b03-07', indicatorId: 'b03-07' });
    const chosen = keptAs({ ...saved, source: Accountant, indicatorId: '34' });

    it('keeps in one group what the mapping would cut in two by now', () => {
      const parts = [{ ...expense, indicatorId: 'b03-21' }, tax];
      const groups = groupCashFlowParts(parts, new Map(parts.map((part) => [part, chosen])));

      expect(groups).toMatchObject([
        {
          groupNo: 1,
          amount: 11_000_000,
          contraAccountIds: ['acc-1331', 'acc-6427'],
          source: Accountant,
          indicatorId: '34',
          // The mapping has no one answer for it: what it had stays.
          auto: { classification: ECashFlowClassification.Classified, indicatorId: 'b03-07' },
        },
      ]);
    });

    it('keeps apart what the mapping would put together by now, each with its own', () => {
      const groups = groupCashFlowParts([expense, tax], new Map([[tax, chosen]]));

      expect(
        groups.map(({ groupNo, source, indicatorId }) => [groupNo, source, indicatorId]),
      ).toEqual([
        [1, Auto, 'b03-07'],
        [2, Accountant, '34'],
      ]);
    });

    it('says what the mapping gives now, where it gives one indicator', () => {
      const moved = { ...expense, indicatorId: 'b03-21' };
      const auto = { classification: ECashFlowClassification.Classified, indicatorId: 'b03-21' };

      expect(groupCashFlowParts([moved], new Map([[moved, chosen]]))).toMatchObject([
        { auto, indicatorId: '34' },
      ]);
    });

    it('leaves where it was a group nobody chose an indicator for: the one its original has', () => {
      const moved = { ...expense, indicatorId: 'b03-21' };
      const auto = { classification: ECashFlowClassification.Classified, indicatorId: 'b03-07' };

      expect(groupCashFlowParts([moved], new Map([[moved, keptAs(saved)]]))).toMatchObject([
        { auto, ...auto, source: Auto },
      ]);
    });

    it('is one group for both of its partners, or one for each mark that goes on with it', () => {
      const parts = [
        cashFlowPart({ contraPartnerId: 'song-hong', amount: 15_000_000 }),
        cashFlowPart({ contraPartnerId: 'an-phat', contraLineNo: 2, amount: 5_000_000 }),
      ];
      const groupsOf = (all: typeof parts) =>
        groupCashFlowParts(all, new Map(all.map((part) => [part, chosen]))).map(
          ({ contraPartnerId, amount, indicatorId }) => [contraPartnerId, amount, indicatorId],
        );
      expect(groupsOf(parts)).toEqual([[null, 20_000_000, '34']]);
      expect(groupsOf(parts.map((part, index) => ({ ...part, isInternal: index === 1 })))).toEqual([
        ['song-hong', 15_000_000, '34'],
        ['an-phat', 5_000_000, '34'],
      ]);
    });

    it('hands on the parts of a split, whose indicators are theirs', () => {
      const split = keptAs(...savedSplit([12_000_000, 8_000_000]));
      const part = cashFlowPart();
      const [group] = groupCashFlowParts([part], new Map([[part, split]]));
      expect(group).toMatchObject({ amount: 20_000_000, source: Accountant, kept: split });
    });
  });

  it('keeps the indicator the author chose on a group still there (QT-79)', () => {
    const groups = groupCashFlowParts([classified(1, '6427', null)]);
    const [chosen] = applyCashFlowChoices(groups, [
      { lineNo: 3, groupNo: 1, contraAccountText: '6427', indicatorId: 'b03-07' },
      { lineNo: 3, groupNo: 9, contraAccountText: '331', indicatorId: 'b03-02' },
      { lineNo: 1, groupNo: 1, contraAccountText: '6427', indicatorId: 'b03-02' },
    ]);
    expect(chosen).toMatchObject({
      classification: ECashFlowClassification.Classified,
      indicatorId: 'b03-07',
      source: ECashFlowIndicatorSource.Accountant,
      auto: { classification: ECashFlowClassification.Unclassified, indicatorId: null },
    });
  });

  it('leaves an indicator with the accounts it was chosen for, whatever their number now', () => {
    const groups = groupCashFlowParts([
      classified(1, '6427', 'b03-07'),
      classified(2, '331', 'b03-02'),
    ]);
    const chosenFor = (groupNo: number, contraAccountText: string) =>
      applyCashFlowChoices(groups, [
        { lineNo: 3, groupNo, contraAccountText, indicatorId: 'b03-21' },
      ]).map(({ indicatorId }) => indicatorId);

    expect(chosenFor(2, '331')).toEqual(['b03-07', 'b03-21']);
    // The form was shown them before the first line was added.
    expect(chosenFor(1, '331')).toEqual(['b03-07', 'b03-21']);
    expect(chosenFor(1, '133, 6427')).toEqual(['b03-07', 'b03-02']);
  });

  it('keeps an indicator on the one cash line its accounts have come to with others (QT-78 g)', () => {
    const chosenFor = (
      parts: readonly IClassifiedCashFlowPart[],
      ...choices: readonly [string, string][]
    ) =>
      applyCashFlowChoices(
        groupCashFlowParts(parts),
        choices.map(([contraAccountText, indicatorId], index) => ({
          lineNo: 3,
          groupNo: index + 1,
          contraAccountText,
          indicatorId,
        })),
      ).map((group) => [group.contraAccountText, group.indicatorId]);
    const taxed = [classified(1, '1331', 'b03-02'), classified(2, '6427', 'b03-02')];

    expect(chosenFor(taxed, ['6427', 'b03-21'])).toEqual([['1331, 6427', 'b03-21']]);
    // One of its accounts has left.
    expect(chosenFor(taxed, ['331, 6427', 'b03-21'])).toEqual([['1331, 6427', 'b03-02']]);
    // Of two that hold it, the one of its accounts alone; of two alike, neither.
    const inGroup = { ...classified(3, '6427', 'b03-02'), isInternal: true };
    expect(chosenFor([...taxed, inGroup], ['6427', 'b03-21'])).toEqual([
      ['1331, 6427', 'b03-02'],
      ['6427', 'b03-21'],
    ]);
    const other = { ...classified(4, '111', 'b03-02'), isInternal: true };
    expect(chosenFor([...taxed, inGroup, other], ['6427', 'b03-21'])).toEqual([
      ['1331, 6427', 'b03-02'],
      ['111, 6427', 'b03-02'],
    ]);
    // Two that have come to one cash line: the first stands, and the form says so of the other.
    expect(chosenFor(taxed, ['1331', 'b03-21'], ['6427', 'b03-07'])).toEqual([
      ['1331, 6427', 'b03-21'],
    ]);
  });

  it('tells apart by their number the cash lines against the same accounts (QT-78 b)', () => {
    const groups = groupCashFlowParts([
      classified(1, '331', 'b03-02'),
      { ...classified(2, '331', 'b03-02'), isInternal: true },
    ]);
    const chosenFor = (groupNo: number) =>
      applyCashFlowChoices(groups, [
        { lineNo: 3, groupNo, contraAccountText: '331', indicatorId: 'b03-21' },
      ]).map(({ indicatorId }) => indicatorId);

    expect(chosenFor(1)).toEqual(['b03-21', 'b03-02']);
    expect(chosenFor(2)).toEqual(['b03-02', 'b03-21']);
    expect(chosenFor(3)).toEqual(['b03-02', 'b03-02']);
  });

  it('keeps "Không tính" chosen on a posted entry as the accountant chose it (QT-79)', () => {
    const groups = groupCashFlowParts([classified(1, '6427', 'b03-07')]);
    const [chosen] = applyCashFlowChoices(groups, [
      { lineNo: 3, groupNo: 1, contraAccountText: '6427', indicatorId: null },
    ]);
    expect(chosen).toMatchObject({
      classification: ECashFlowClassification.Excluded,
      indicatorId: null,
      source: ECashFlowIndicatorSource.Accountant,
    });
  });
});
