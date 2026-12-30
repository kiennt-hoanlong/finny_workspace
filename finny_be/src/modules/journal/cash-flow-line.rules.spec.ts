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
  composeTurnedSources,
  findCashFlowEditRefusal,
  ICashFlowEditFacts,
  isChoiceComplete,
  isGroupAsRead,
  isPayrollEntry,
  oppositeDirection,
  readCashFlowSources,
  TCashFlowSource,
  toIndicatorRef,
} from './cash-flow-line.rules';

const facts = (overrides: Partial<ICashFlowEditFacts>): ICashFlowEditFacts => ({
  status: EJournalEntryStatus.Posted,
  isOfOriginal: false,
  periodIsOpen: true,
  reversalPeriodIsOpen: null,
  ...overrides,
});

const source = (overrides: Partial<TCashFlowSource>): TCashFlowSource => ({
  cashLineNo: null,
  contraLineNo: 1,
  contraAccountId: 'acc-331',
  amount: 20_000_000,
  mappingRowId: null,
  mappingLabel: null,
  isByCurrencyRule: false,
  origin: null,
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

describe('toIndicatorRef', () => {
  it('leaves out the number the line has on the printed statement', () => {
    const line = { id: 'b03-02', code: '02', name: '2. Tiền chi trả cho người cung cấp' };
    expect(toIndicatorRef(line)).toEqual({ ...line, name: 'Tiền chi trả cho người cung cấp' });
    const opening = { id: 'b03-60', code: '60', name: 'Tiền và tương đương tiền đầu kỳ' };
    expect(toIndicatorRef(opening)).toEqual(opening);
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
    const saved = source({ cashLineNo: 2 });
    expect(readCashFlowSources([saved])).toEqual([saved]);
    expect(() => readCashFlowSources([{ contraLineNo: '1' }])).toThrow();
  });

  it('reads a line saved before what it keeps more of by now', () => {
    const { cashLineNo, isByCurrencyRule, origin, ...before } = source({});
    expect([cashLineNo, isByCurrencyRule, origin]).toEqual([null, false, null]);
    expect(readCashFlowSources([before])).toEqual([source({})]);
  });
});

describe('composeTurnedSources (QT-78 f)', () => {
  const bank = { contraAccountId: 'acc-6427', amount: 1_000_000 };

  it('gives the lines of a reversal the reasons of the ones they turn around', () => {
    const own = [
      source({ cashLineNo: 5, contraLineNo: 2, mappingRowId: 'row-9', mappingLabel: '3311' }),
      source({ cashLineNo: 5, contraLineNo: 4, ...bank }),
    ];
    const sources = [
      source({ cashLineNo: 3, contraLineNo: 1, ...bank, isByCurrencyRule: true }),
      source({ cashLineNo: 3, contraLineNo: 2, mappingRowId: 'row-1', mappingLabel: '331' }),
    ];

    expect(composeTurnedSources(own, { origin: '3 1, 3 2', sources })).toEqual([
      source({
        cashLineNo: 5,
        contraLineNo: 2,
        mappingRowId: 'row-1',
        mappingLabel: '331',
        origin: '3 1, 3 2',
      }),
      source({
        cashLineNo: 5,
        contraLineNo: 4,
        ...bank,
        isByCurrencyRule: true,
        origin: '3 1, 3 2',
      }),
    ]);
  });

  it('leaves a line its own reason where the original says none', () => {
    const own = [source({ mappingRowId: 'row-9', mappingLabel: '331' })];
    expect(composeTurnedSources(own, { origin: '3 1', sources: [] })).toEqual([
      source({ mappingRowId: 'row-9', mappingLabel: '331', origin: '3 1' }),
    ]);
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
