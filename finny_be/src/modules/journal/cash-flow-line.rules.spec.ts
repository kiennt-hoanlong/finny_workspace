import {
  ECashFlowAssignmentBasis,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowSkipReason,
  EJournalEntryOrigin,
  EJournalEntryStatus,
} from '@finny/shared';
import {
  canEditCashFlowLine,
  composeAssignmentBasis,
  findCashFlowEditRefusal,
  findMirrorGroup,
  ICashFlowEditFacts,
  isChoiceComplete,
  isGroupAsRead,
  isPayrollEntry,
  oppositeDirection,
  readCashFlowSources,
  TCashFlowSource,
} from './cash-flow-line.rules';

const facts = (overrides: Partial<ICashFlowEditFacts>): ICashFlowEditFacts => ({
  status: EJournalEntryStatus.Posted,
  isOfOriginal: false,
  periodIsOpen: true,
  reversalPeriodIsOpen: null,
  ...overrides,
});

const source = (overrides: Partial<TCashFlowSource>): TCashFlowSource => ({
  contraLineNo: 1,
  contraAccountId: 'acc-331',
  amount: 20_000_000,
  mappingRowId: null,
  mappingLabel: null,
  isByCurrencyRule: false,
  ...overrides,
});

describe('findCashFlowEditRefusal (data-design 5.7)', () => {
  it('lets the lines of a posted or reversed entry of an open period change', () => {
    expect(findCashFlowEditRefusal(facts({}))).toBeNull();
    expect(
      findCashFlowEditRefusal(
        facts({ status: EJournalEntryStatus.Reversed, reversalPeriodIsOpen: true }),
      ),
    ).toBeNull();
  });

  it('refuses in the order of 5.7: not posted, one a reversal has of its original, a locked period', () => {
    expect(
      findCashFlowEditRefusal(facts({ status: EJournalEntryStatus.Cancelled, isOfOriginal: true })),
    ).toBe(ECashFlowSkipReason.EntryNotPosted);
    expect(findCashFlowEditRefusal(facts({ isOfOriginal: true, periodIsOpen: false }))).toBe(
      ECashFlowSkipReason.EntryIsReversal,
    );
    expect(findCashFlowEditRefusal(facts({ periodIsOpen: false }))).toBe(
      ECashFlowSkipReason.PeriodLocked,
    );
  });

  it('refuses a reversed entry whose reversal stands in a locked period (M-18)', () => {
    expect(
      findCashFlowEditRefusal(
        facts({ status: EJournalEntryStatus.Reversed, reversalPeriodIsOpen: false }),
      ),
    ).toBe(ECashFlowSkipReason.PeriodLocked);
  });

  it('offers no line of an inactive company', () => {
    expect(canEditCashFlowLine({ ...facts({}), companyIsActive: true })).toBe(true);
    expect(canEditCashFlowLine({ ...facts({}), companyIsActive: false })).toBe(false);
  });
});

describe('isChoiceComplete (QT-79)', () => {
  it('pairs an indicator with CLASSIFIED and nothing with EXCLUDED', () => {
    const { Classified, Excluded } = ECashFlowClassification;
    expect(isChoiceComplete({ classification: Classified, indicatorId: 'b03-02' })).toBe(true);
    expect(isChoiceComplete({ classification: Excluded, indicatorId: null })).toBe(true);
    expect(isChoiceComplete({ classification: Classified, indicatorId: null })).toBe(false);
    expect(isChoiceComplete({ classification: Excluded, indicatorId: 'b03-02' })).toBe(false);
  });
});

describe('composeAssignmentBasis (chốt 6b A4)', () => {
  it('names the rows of the mapping that matched, once each', () => {
    const label = '331 Chi trả cho người cung cấp';
    expect(
      composeAssignmentBasis(
        [
          source({ mappingRowId: 'row-1', mappingLabel: label }),
          source({ contraLineNo: 2, mappingRowId: 'row-1', mappingLabel: label }),
          source({ contraLineNo: 3 }),
        ],
        EJournalEntryOrigin.Manual,
      ),
    ).toEqual({ basis: ECashFlowAssignmentBasis.Mapping, mappingLabels: [label] });
  });

  it('tells the rule on exchange differences, unless a row matched another part', () => {
    const effect = source({ isByCurrencyRule: true });
    const { Mapping, ForeignCurrency } = ECashFlowAssignmentBasis;
    const { Manual } = EJournalEntryOrigin;

    expect(composeAssignmentBasis([effect], Manual)).toEqual({
      basis: ForeignCurrency,
      mappingLabels: [],
    });
    expect(
      composeAssignmentBasis(
        [effect, source({ mappingRowId: 'row-1', mappingLabel: '413' })],
        Manual,
      ).basis,
    ).toBe(Mapping);
  });

  it('falls back on the module of the voucher, else on nothing matched', () => {
    expect(composeAssignmentBasis([source({})], EJournalEntryOrigin.SourceDocument)).toEqual({
      basis: ECashFlowAssignmentBasis.Module,
      mappingLabels: [],
    });
    expect(composeAssignmentBasis([source({})], EJournalEntryOrigin.Manual)).toEqual({
      basis: ECashFlowAssignmentBasis.NoMatch,
      mappingLabels: [],
    });
  });

  it('reads the column as the rebuild writes it, and nothing else', () => {
    expect(readCashFlowSources([source({})])).toEqual([source({})]);
    expect(() => readCashFlowSources([{ contraLineNo: '1' }])).toThrow();
  });

  it('reads a line saved before the rule on exchange differences as one without it', () => {
    const { isByCurrencyRule, ...before } = source({});
    expect(isByCurrencyRule).toBe(false);
    expect(readCashFlowSources([before])).toEqual([source({})]);
  });
});

describe('isPayrollEntry (QT-59 d)', () => {
  it('hides the text of an entry with a line about pay', () => {
    const bank = { accountCode: '1121', isPayrollItem: false };
    expect(isPayrollEntry(EJournalEntryOrigin.Manual, [bank])).toBe(false);
    expect(
      isPayrollEntry(EJournalEntryOrigin.Manual, [
        bank,
        { accountCode: '3341', isPayrollItem: false },
      ]),
    ).toBe(true);
    expect(isPayrollEntry(EJournalEntryOrigin.PayrollImport, [bank])).toBe(true);
  });
});

describe('isGroupAsRead (route 6.3)', () => {
  const parts = [
    { id: 'a', version: 2 },
    { id: 'b', version: 0 },
  ];

  it('wants every part of the group at its version, in any order', () => {
    expect(isGroupAsRead(parts, [...parts].reverse())).toBe(true);
  });

  it('refuses a part missing, a part too many, a version moved or an id sent twice', () => {
    expect(isGroupAsRead(parts, [{ id: 'a', version: 2 }])).toBe(false);
    expect(isGroupAsRead(parts, [...parts, { id: 'c', version: 0 }])).toBe(false);
    expect(
      isGroupAsRead(parts, [
        { id: 'a', version: 1 },
        { id: 'b', version: 0 },
      ]),
    ).toBe(false);
    expect(
      isGroupAsRead(parts, [
        { id: 'a', version: 2 },
        { id: 'a', version: 2 },
      ]),
    ).toBe(false);
  });
});

describe('oppositeDirection', () => {
  it('turns money in into money out and back (QT-78 f)', () => {
    expect(oppositeDirection(ECashFlowDirection.In)).toBe(ECashFlowDirection.Out);
    expect(oppositeDirection(ECashFlowDirection.Out)).toBe(ECashFlowDirection.In);
  });
});

describe('findMirrorGroup (M-18)', () => {
  const { In, Out } = ECashFlowDirection;
  const group = (overrides: object = {}) => ({
    place: 'line 1, group 1',
    cashAccountId: 'acc-1121',
    contraAccountIds: ['acc-331'],
    contraPartnerId: 'p-1',
    direction: Out,
    amount: 25_000_000,
    ...overrides,
  });
  const paid = group();
  const back = group({ direction: In, place: 'line 2, group 1' });

  it('finds the group by its money, whatever line it is on', () => {
    const fee = group({ direction: In, contraAccountIds: ['acc-6427'], amount: 22_000 });
    expect(findMirrorGroup(paid, { siblings: [paid], others: [fee, back] })).toBe(back);
    expect(findMirrorGroup(back, { siblings: [fee, back], others: [paid] })).toBe(paid);
    expect(findMirrorGroup(fee, { siblings: [fee, back], others: [paid] })).toBeNull();
  });

  it.each([
    ['another amount', { amount: 24_000_000 }],
    ['another cash account', { cashAccountId: 'acc-1111' }],
    ['another contra account', { contraAccountIds: ['acc-141'] }],
    ['one contra account more', { contraAccountIds: ['acc-331', 'acc-6427'] }],
    ['another partner', { contraPartnerId: null }],
    ['the same way', { direction: Out }],
  ])('finds none in a reversal amended to move %s', (_case, change) => {
    expect(
      findMirrorGroup(paid, { siblings: [paid], others: [{ ...back, ...change }] }),
    ).toBeNull();
  });

  it('takes groups alike in their order', () => {
    const again = group({ place: 'line 3, group 1' });
    const backAgain = group({ direction: In, place: 'line 4, group 1' });
    const sides = { siblings: [paid, again], others: [back, backAgain] };
    expect(findMirrorGroup(paid, sides)).toBe(back);
    expect(findMirrorGroup(again, sides)).toBe(backAgain);
    expect(findMirrorGroup(again, { ...sides, others: [back] })).toBeNull();
  });
});
