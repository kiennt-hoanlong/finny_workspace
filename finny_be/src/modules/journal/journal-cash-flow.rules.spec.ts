import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  applyCashFlowChoices,
  groupCashFlowParts,
  ICashFlowSourceLine,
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

  it('keeps the indicator the author chose on a group still there (QT-79)', () => {
    const groups = groupCashFlowParts([classified(1, '6427', null)]);
    const [chosen] = applyCashFlowChoices(groups, [
      { lineNo: 3, groupNo: 1, indicatorId: 'b03-07' },
      { lineNo: 3, groupNo: 9, indicatorId: 'b03-02' },
    ]);
    expect(chosen).toMatchObject({
      classification: ECashFlowClassification.Classified,
      indicatorId: 'b03-07',
      source: ECashFlowIndicatorSource.Accountant,
      auto: { classification: ECashFlowClassification.Unclassified, indicatorId: null },
    });
  });

  it('keeps "Không tính" chosen on a posted entry as the accountant chose it (QT-79)', () => {
    const groups = groupCashFlowParts([classified(1, '6427', 'b03-07')]);
    const [chosen] = applyCashFlowChoices(groups, [{ lineNo: 3, groupNo: 1, indicatorId: null }]);
    expect(chosen).toMatchObject({
      classification: ECashFlowClassification.Excluded,
      indicatorId: null,
      source: ECashFlowIndicatorSource.Accountant,
    });
  });
});
