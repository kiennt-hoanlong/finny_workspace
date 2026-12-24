import {
  EApiErrorCode,
  ENumberingChoiceStatus,
  ENumberingIssue,
  ENumberingPart,
  ENumberingRowFilter,
  ENumberResetCycle,
  INumberingRuleInput,
  INumberingRuleView,
  matchesRowFilter,
  pickRuleInForce,
} from '@finny/shared';
import {
  composeFirstNumber,
  composeLastIssued,
  composeRuleViews,
  composeSuggestionDay,
  findChangeDateRefusal,
  findDraftRefusal,
  formatDisplayDay,
  INumberingRowFacts,
  isCatchUpCycle,
  ISuggestionSequence,
  pickKeptSuggestions,
} from './numbering-rule.rules';

const YEAR_2027 = { id: 'fy27', year: 2027, startDate: '2027-01-01', endDate: '2027-12-31' };
const YEAR_2028 = { id: 'fy28', year: 2028, startDate: '2028-01-01', endDate: '2028-12-31' };

const input = (over: Partial<INumberingRuleInput> = {}): INumberingRuleInput => ({
  voucherTypeId: 'pt',
  prefix: 'PT',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  ...over,
});

const stored = (over: Partial<INumberingRowFacts['rules'][number]> = {}) => ({
  id: 'rule-1',
  prefix: 'PC' as string | null,
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly as ENumberResetCycle,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  effectiveTo: null as string | null,
  choiceStatus: ENumberingChoiceStatus.Custom as ENumberingChoiceStatus,
  lockedAt: null as Date | null,
  ...over,
});

const facts = (over: Partial<INumberingRowFacts> = {}): INumberingRowFacts => ({
  rules: [],
  suggestion: {
    prefix: 'PC',
    pattern: '{PREFIX}-{YYYY}-{SEQ}',
    seqLength: 5,
    resetCycle: ENumberResetCycle.Yearly,
  },
  isSuggestionLocked: false,
  isJournal: false,
  years: [YEAR_2027, YEAR_2028],
  lastIssuedByCycle: new Map(),
  today: '2026-12-21',
  ...over,
});

const view = (over: Partial<INumberingRuleView>): INumberingRuleView => ({
  id: 'rule-1',
  prefix: 'PC',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: ENumberResetCycle.Yearly,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  effectiveTo: null,
  choiceStatus: ENumberingChoiceStatus.Custom,
  isLocked: false,
  sampleNumber: 'PC-2027-00001',
  ...over,
});

describe('isCatchUpCycle (QT-73 h)', () => {
  it('counts the cycles up to 2026 as caught up, the later ones and a sequence that never restarts as not', () => {
    expect(isCatchUpCycle('2025')).toBe(true);
    expect(isCatchUpCycle('2026')).toBe(true);
    expect(isCatchUpCycle('2026-12')).toBe(true);
    expect(isCatchUpCycle('2027')).toBe(false);
    expect(isCatchUpCycle('2027-01')).toBe(false);
    expect(isCatchUpCycle('ALL')).toBe(false);
  });
});

describe('composeSuggestionDay', () => {
  it('dates a suggestion from 01/01/2027, or from today once that is later', () => {
    expect(composeSuggestionDay('2026-12-21')).toBe('2027-01-01');
    expect(composeSuggestionDay('2027-06-15')).toBe('2027-06-15');
  });
});

describe('formatDisplayDay', () => {
  it('writes a day as dd/mm/yyyy', () => {
    expect(formatDisplayDay('2028-01-01')).toBe('01/01/2028');
  });
});

describe('pickRuleInForce', () => {
  const later = { effectiveFrom: '2028-01-01' };
  const earlier = { effectiveFrom: '2027-01-01' };

  it('takes the latest rule started by today', () => {
    expect(pickRuleInForce([later, earlier], '2028-03-01')).toBe(later);
    expect(pickRuleInForce([later, earlier], '2027-06-01')).toBe(earlier);
  });

  it('takes the earliest one while none has started yet', () => {
    expect(pickRuleInForce([later, earlier], '2026-12-21')).toBe(earlier);
  });

  it('takes a suggestion, which has no date', () => {
    const suggestion = { effectiveFrom: null };
    expect(pickRuleInForce([suggestion], '2026-12-21')).toBe(suggestion);
  });
});

describe('matchesRowFilter (4.17 bước 1)', () => {
  const lockedOld = view({
    id: 'old',
    isLocked: true,
    choiceStatus: ENumberingChoiceStatus.Suggested,
  });
  const newer = view({ id: 'new', effectiveFrom: '2028-01-01' });

  it('keeps every row without a filter', () => {
    expect(matchesRowFilter([newer], ENumberingRowFilter.All, '2026-12-21')).toBe(true);
  });

  it('filters on the choice of the rule in force', () => {
    const rules = [newer, lockedOld];
    expect(matchesRowFilter(rules, ENumberingRowFilter.Suggested, '2027-06-01')).toBe(true);
    expect(matchesRowFilter(rules, ENumberingRowFilter.Custom, '2027-06-01')).toBe(false);
    expect(matchesRowFilter(rules, ENumberingRowFilter.Custom, '2028-02-01')).toBe(true);
  });

  it('counts a row as locked when any of its rules is', () => {
    expect(matchesRowFilter([newer, lockedOld], ENumberingRowFilter.Locked, '2028-02-01')).toBe(
      true,
    );
    expect(matchesRowFilter([newer], ENumberingRowFilter.Locked, '2028-02-01')).toBe(false);
  });
});

describe('findDraftRefusal (5a to 5h, QT-73 e, QT-75)', () => {
  const free = { isJournal: false, isFirstRule: true };

  it('passes a valid rule', () => {
    expect(findDraftRefusal(input(), free)).toBeNull();
    expect(findDraftRefusal(input({ startNumber: 346 }), free)).toBeNull();
  });

  it('answers the first issue of the pattern, and the part written twice for 5h', () => {
    expect(findDraftRefusal(input({ pattern: '{PREFIX}-{YYYY}' }), free)).toEqual({
      code: EApiErrorCode.NumberingRuleInvalid,
      mentions: [ENumberingIssue.SequenceMissing],
    });
    expect(findDraftRefusal(input({ pattern: '{PREFIX}-{SEQ}-{SEQ}' }), free)).toEqual({
      code: EApiErrorCode.NumberingRuleInvalid,
      mentions: [ENumberingIssue.PartRepeated, ENumberingPart.Sequence],
    });
    expect(findDraftRefusal(input({ prefix: null }), free)).toEqual({
      code: EApiErrorCode.NumberingRuleInvalid,
      mentions: [ENumberingIssue.PrefixMissing],
    });
    expect(findDraftRefusal(input({ seqLength: 11 }), free)?.mentions).toEqual([
      ENumberingIssue.LengthOutOfRange,
    ]);
    expect(findDraftRefusal(input({ startNumber: 0 }), free)?.mentions).toEqual([
      ENumberingIssue.StartBelowOne,
    ]);
  });

  it('keeps the start number at 1 for any rule but the first of the type (QT-73 e)', () => {
    const later = { isJournal: false, isFirstRule: false };
    expect(findDraftRefusal(input({ startNumber: 5 }), later)).toEqual({
      code: EApiErrorCode.NumberingValueFixed,
      mentions: [],
    });
    expect(findDraftRefusal(input(), later)).toBeNull();
  });

  it('starts the first rule of the row on the first numbered day (QT-73 h)', () => {
    const later = { isJournal: false, isFirstRule: false };
    const journal = { isJournal: true, isFirstRule: true };
    expect(findDraftRefusal(input({ effectiveFrom: '2027-03-01' }), free)).toEqual({
      code: EApiErrorCode.NumberingValueFixed,
      mentions: [],
    });
    expect(
      findDraftRefusal(input({ voucherTypeId: null, effectiveFrom: '2028-01-01' }), journal)?.code,
    ).toBe(EApiErrorCode.NumberingValueFixed);
    expect(findDraftRefusal(input({ effectiveFrom: '2027-03-01' }), later)).toBeNull();
  });

  it('keeps entry numbers yearly and from 1 (QT-75)', () => {
    const journal = { isJournal: true, isFirstRule: true };
    const monthly = input({
      voucherTypeId: null,
      pattern: '{PREFIX}{YY}{MM}/{SEQ}',
      resetCycle: ENumberResetCycle.Monthly,
    });
    expect(findDraftRefusal(monthly, journal)?.code).toBe(EApiErrorCode.NumberingValueFixed);
    expect(findDraftRefusal(input({ voucherTypeId: null, startNumber: 5 }), journal)?.code).toBe(
      EApiErrorCode.NumberingValueFixed,
    );
    expect(findDraftRefusal(input({ voucherTypeId: null, prefix: 'SBT' }), journal)).toBeNull();
  });
});

describe('findChangeDateRefusal (Đổi từ ngày 3a, 3b, 5g)', () => {
  const yearly = { resetCycle: ENumberResetCycle.Yearly, effectiveFrom: '2027-01-01' };
  const ask = { typeName: 'Phiếu chi', years: [YEAR_2027, YEAR_2028] };

  it('refuses a day before today in Viet Nam first (3b)', () => {
    expect(
      findChangeDateRefusal({ ...ask, base: yearly, day: '2026-12-20', today: '2026-12-21' }),
    ).toEqual({ code: EApiErrorCode.NumberingEffectiveDatePast, mentions: [] });
  });

  it('wants the first day of the next fiscal year for a yearly rule (3a)', () => {
    expect(
      findChangeDateRefusal({ ...ask, base: yearly, day: '2028-02-01', today: '2026-12-21' }),
    ).toEqual({
      code: EApiErrorCode.NumberingNotNextCycle,
      mentions: [ENumberResetCycle.Yearly, '01/01/2028'],
    });
    expect(
      findChangeDateRefusal({ ...ask, base: yearly, day: '2028-01-01', today: '2026-12-21' }),
    ).toBeNull();
  });

  it('takes the day after the current fiscal year when the next one is not open', () => {
    const shortYear = { id: 'fy', year: 2027, startDate: '2027-01-01', endDate: '2027-09-30' };
    expect(
      findChangeDateRefusal({
        typeName: 'Phiếu chi',
        years: [shortYear],
        base: yearly,
        day: '2027-10-01',
        today: '2027-06-15',
      }),
    ).toBeNull();
  });

  it('counts from today once the old rule has started', () => {
    expect(
      findChangeDateRefusal({ ...ask, base: yearly, day: '2028-07-01', today: '2028-06-15' }),
    ).toEqual({
      code: EApiErrorCode.NumberingNotNextCycle,
      mentions: [ENumberResetCycle.Yearly, '01/01/2029'],
    });
  });

  it('wants the first day of the next month for a monthly rule (3a, R43)', () => {
    const monthly = { resetCycle: ENumberResetCycle.Monthly, effectiveFrom: '2027-01-01' };
    expect(
      findChangeDateRefusal({ ...ask, base: monthly, day: '2027-01-15', today: '2027-01-10' }),
    ).toEqual({
      code: EApiErrorCode.NumberingNotNextCycle,
      mentions: [ENumberResetCycle.Monthly, '01/02/2027'],
    });
    expect(
      findChangeDateRefusal({ ...ask, base: monthly, day: '2027-02-01', today: '2027-01-10' }),
    ).toBeNull();
  });

  it('takes any day from today on for a rule that never restarts (QT-73 d, E25, E26)', () => {
    const never = { resetCycle: ENumberResetCycle.Never, effectiveFrom: '2026-12-01' };
    expect(
      findChangeDateRefusal({ ...ask, base: never, day: '2026-12-21', today: '2026-12-21' }),
    ).toBeNull();
    expect(
      findChangeDateRefusal({ ...ask, base: never, day: '2026-12-21', today: '2026-12-22' })?.code,
    ).toBe(EApiErrorCode.NumberingEffectiveDatePast);
  });

  it('refuses a day the old rule already starts on (5g)', () => {
    const never = { resetCycle: ENumberResetCycle.Never, effectiveFrom: '2027-01-01' };
    expect(
      findChangeDateRefusal({ ...ask, base: never, day: '2027-01-01', today: '2026-12-21' }),
    ).toEqual({
      code: EApiErrorCode.NumberingEffectiveDateTaken,
      mentions: ['Phiếu chi', '01/01/2027'],
    });
  });
});

describe('composeFirstNumber (Đổi từ ngày 3c, QT-73 d)', () => {
  const years = [YEAR_2027, YEAR_2028];

  it('starts a new cycle from 1, its year that of the fiscal year', () => {
    expect(
      composeFirstNumber(
        { prefix: 'PC', pattern: '{PREFIX}{YY}{MM}/{SEQ}', seqLength: 4, resetCycle: 'MONTHLY' },
        '2028-01-01',
        years,
        new Map(),
      ),
    ).toBe('PC2801/0001');
  });

  it('goes on from the last number of a sequence of the same cycle', () => {
    expect(
      composeFirstNumber(
        { prefix: 'PT', pattern: '{PREFIX}/{SEQ}', seqLength: 6, resetCycle: 'NEVER' },
        '2027-02-01',
        years,
        new Map([['ALL', 350]]),
      ),
    ).toBe('PT/000351');
  });
});

describe('composeLastIssued (Đổi từ ngày: what the rule in force gave)', () => {
  it('prints the last number of the current cycle by the rule in force', () => {
    expect(
      composeLastIssued(
        facts({
          rules: [stored({ lockedAt: new Date('2027-01-05T00:00:00Z') })],
          lastIssuedByCycle: new Map([['2027', 128]]),
          today: '2027-03-10',
        }),
      ),
    ).toEqual({ lastIssued: 128, lastIssuedNumber: 'PC-2027-00128' });
  });

  it('reads the cycle of the rule in force, not of a later one', () => {
    expect(
      composeLastIssued(
        facts({
          rules: [
            stored({ id: 'rule-next', effectiveFrom: '2028-01-01', resetCycle: 'MONTHLY' }),
            stored({ effectiveTo: '2027-12-31' }),
          ],
          lastIssuedByCycle: new Map([
            ['2027', 40],
            ['2028-01', 3],
          ]),
          today: '2027-06-01',
        }),
      ),
    ).toEqual({ lastIssued: 40, lastIssuedNumber: 'PC-2027-00040' });
  });

  it('prints by the suggestion while the company stored no rule, and counts from 2027', () => {
    expect(
      composeLastIssued(
        facts({
          suggestion: {
            prefix: 'PT',
            pattern: '{PREFIX}-{SEQ}',
            seqLength: 6,
            resetCycle: 'NEVER',
          },
          lastIssuedByCycle: new Map([['ALL', 350]]),
        }),
      ),
    ).toEqual({ lastIssued: 350, lastIssuedNumber: 'PT-000350' });
  });

  it('answers null when the current cycle gave nothing', () => {
    expect(
      composeLastIssued(facts({ lastIssuedByCycle: new Map([['2026', 9]]), today: '2027-02-01' })),
    ).toEqual({ lastIssued: null, lastIssuedNumber: null });
  });
});

describe('composeRuleViews (4.17 bước 1)', () => {
  it('shows the suggestion of the type when the company stored no rule, dated 01/01/2027', () => {
    expect(composeRuleViews(facts())).toEqual([
      {
        id: null,
        prefix: 'PC',
        pattern: '{PREFIX}-{YYYY}-{SEQ}',
        seqLength: 5,
        resetCycle: ENumberResetCycle.Yearly,
        startNumber: 1,
        effectiveFrom: null,
        effectiveTo: null,
        choiceStatus: ENumberingChoiceStatus.Suggested,
        isLocked: false,
        sampleNumber: 'PC-2027-00001',
      },
    ]);
  });

  it('locks a suggestion that gave a number (QT-73 a, 1a)', () => {
    const [suggestion] = composeRuleViews(facts({ isSuggestionLocked: true }));
    expect(suggestion?.isLocked).toBe(true);
  });

  it('shows the stored rules latest first, the first one from its start number', () => {
    const views = composeRuleViews(
      facts({
        rules: [
          stored({
            id: 'new',
            pattern: '{PREFIX}{YY}{MM}/{SEQ}',
            seqLength: 4,
            resetCycle: ENumberResetCycle.Monthly,
            effectiveFrom: '2028-01-01',
          }),
          stored({
            id: 'old',
            prefix: 'GBN',
            pattern: '{PREFIX}-{SEQ}',
            seqLength: 6,
            resetCycle: ENumberResetCycle.Never,
            startNumber: 346,
            effectiveTo: '2027-12-31',
            lockedAt: new Date('2027-01-05T00:00:00Z'),
          }),
        ],
      }),
    );
    expect(
      views.map(({ id, isLocked, sampleNumber, effectiveTo }) => ({
        id,
        isLocked,
        sampleNumber,
        effectiveTo,
      })),
    ).toEqual([
      { id: 'new', isLocked: false, sampleNumber: 'PC2801/0001', effectiveTo: null },
      { id: 'old', isLocked: true, sampleNumber: 'GBN-000346', effectiveTo: '2027-12-31' },
    ]);
  });

  it('goes on from the numbers given when a rule that never restarts follows another (QT-73 d)', () => {
    const [next] = composeRuleViews(
      facts({
        rules: [
          stored({
            id: 'new',
            prefix: 'PT',
            pattern: '{PREFIX}/{SEQ}',
            seqLength: 6,
            resetCycle: ENumberResetCycle.Never,
            effectiveFrom: '2027-02-01',
          }),
          stored({
            id: 'old',
            prefix: 'PT',
            pattern: '{PREFIX}-{SEQ}',
            seqLength: 6,
            resetCycle: ENumberResetCycle.Never,
            lockedAt: new Date('2027-01-05T00:00:00Z'),
          }),
        ],
        lastIssuedByCycle: new Map([['ALL', 350]]),
      }),
    );
    expect(next?.sampleNumber).toBe('PT/000351');
  });

  it('writes a rule stored without prefix with an empty one', () => {
    const [rule] = composeRuleViews(
      facts({ rules: [stored({ prefix: null, pattern: '{YYYY}-{SEQ}' })] }),
    );
    expect(rule).toMatchObject({ prefix: '', sampleNumber: '2027-00001' });
  });
});

describe('pickKeptSuggestions (4.10 3e)', () => {
  const at = new Date('2027-01-05T02:00:00Z');
  const later = new Date('2027-02-01T02:00:00Z');
  const sequence = (over: Partial<ISuggestionSequence>): ISuggestionSequence => ({
    companyId: 'hl',
    numberingRuleId: null,
    firstIssuedAt: at,
    cycleKey: '2027',
    ...over,
  });

  it('keeps the suggestion of a company that gave a number by it, from its first number', () => {
    expect(
      pickKeptSuggestions(
        [sequence({}), sequence({ cycleKey: '2028', firstIssuedAt: later })],
        new Set(),
      ),
    ).toEqual([{ companyId: 'hl', lockedAt: at }]);
  });

  it('leaves a company that set its own rule, gave no number, or only caught up', () => {
    expect(
      pickKeptSuggestions(
        [
          sequence({ companyId: 'md' }),
          sequence({ companyId: 'cx', firstIssuedAt: null }),
          sequence({ companyId: 'cy', cycleKey: '2025' }),
          sequence({ companyId: 'cz', numberingRuleId: 'rule-1' }),
        ],
        new Set(['md']),
      ),
    ).toEqual([]);
  });
});
