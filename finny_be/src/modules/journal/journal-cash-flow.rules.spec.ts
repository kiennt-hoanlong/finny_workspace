import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
} from '@finny/shared';
import {
  applyCashFlowChoices,
  classifyCashFlowPart,
  groupCashFlowParts,
  ICashFlowMappingRow,
  ICashFlowMappingTable,
  ICashFlowSourceLine,
  isCashAccount,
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
});

const row = (overrides: Partial<ICashFlowMappingRow>): ICashFlowMappingRow => ({
  id: 'row',
  direction: ECashFlowDirection.Out,
  contraAccountId: 'acc-331',
  sampleEntryId: null,
  reportLineId: 'b03-02',
  isExcluded: false,
  label: '02 Tiền chi trả cho người cung cấp',
  ...overrides,
});

const tableOf = (rows: ICashFlowMappingRow[]): ICashFlowMappingTable => ({
  rows,
  chains: new Map([
    ['acc-3311', ['acc-3311', 'acc-331']],
    ['acc-331', ['acc-331']],
    ['acc-6427', ['acc-6427', 'acc-642']],
    ['acc-1331', ['acc-1331', 'acc-133']],
  ]),
});

describe('isCashAccount (QT-78)', () => {
  it('takes 111, 112, 113 and the accounts under them', () => {
    expect(['111', '1121', '113', '1122'].every(isCashAccount)).toBe(true);
    expect(['131', '331', '6427'].some(isCashAccount)).toBe(false);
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

describe('classifyCashFlowPart (FIN-02 QT-90 d)', () => {
  const out331 = { direction: ECashFlowDirection.Out, contraAccountId: 'acc-3311' };

  it('takes the row of an account above the contra account', () => {
    expect(classifyCashFlowPart(out331, tableOf([row({})]), null)).toEqual({
      classification: ECashFlowClassification.Classified,
      indicatorId: 'b03-02',
      mappingRowId: 'row',
      mappingLabel: '02 Tiền chi trả cho người cung cấp',
    });
  });

  it('prefers the row of the template, then the nearest account', () => {
    const rows = [
      row({ id: 'parent' }),
      row({ id: 'own', contraAccountId: 'acc-3311', reportLineId: 'b03-03' }),
      row({ id: 'template', sampleEntryId: 'tpl', reportLineId: 'b03-05' }),
    ];
    expect(classifyCashFlowPart(out331, tableOf(rows), null).mappingRowId).toBe('own');
    expect(classifyCashFlowPart(out331, tableOf(rows), 'tpl').mappingRowId).toBe('template');
  });

  it('skips a row of the other direction or of another template', () => {
    const rows = [
      row({ direction: ECashFlowDirection.In }),
      row({ id: 'other', sampleEntryId: 'another' }),
    ];
    expect(classifyCashFlowPart(out331, tableOf(rows), 'tpl').classification).toBe(
      ECashFlowClassification.Unclassified,
    );
  });

  it('keeps a row that leaves the part out of B03', () => {
    expect(
      classifyCashFlowPart(out331, tableOf([row({ isExcluded: true, reportLineId: null })]), null),
    ).toMatchObject({ classification: ECashFlowClassification.Excluded, indicatorId: null });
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
