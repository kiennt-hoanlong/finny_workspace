import { JournalEntryOrigin, NumberResetCycle } from '@prisma/client';
import {
  composeCycle,
  composeIssuedRange,
  composeNumberUse,
  composeOpeningLastIssued,
  DEFAULT_ENTRY_NUMBERING,
  formatSequenceNumber,
  INumberHolder,
  INumberingRule,
  INumberingRuleRow,
  INumberingYear,
  isNumberKept,
  IVoucherTypeSuggestion,
  pickDocumentRule,
  pickEntryRule,
  pickRuleInForce,
  readSequenceNumber,
} from './journal-numbering.rules';

const FY2027: INumberingYear = {
  id: 'fy-2027',
  year: 2027,
  startDate: '2027-01-01',
  endDate: '2027-12-31',
};

const rowOf = (overrides: Partial<INumberingRuleRow>): INumberingRuleRow => ({
  id: 'rule-1',
  prefix: 'PKT',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: NumberResetCycle.YEARLY,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  effectiveTo: null,
  lockedAt: null,
  ...overrides,
});

const ruleOf = (overrides: Partial<INumberingRule>): INumberingRule => ({
  id: 'rule-1',
  prefix: 'PKT',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: NumberResetCycle.YEARLY,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  isFirst: true,
  isLocked: false,
  ...overrides,
});

const SUGGESTION: IVoucherTypeSuggestion = {
  defaultPrefix: 'PC',
  defaultResetCycle: NumberResetCycle.YEARLY,
  suggestedPattern: null,
  suggestedSeqLength: null,
};

describe('pickRuleInForce', () => {
  const rows = [
    rowOf({ id: 'later', effectiveFrom: '2028-01-01', prefix: 'NEW' }),
    rowOf({ id: 'first', effectiveFrom: '2027-01-01' }),
  ];

  it('takes the last rule started by the day', () => {
    expect(pickRuleInForce(rows, '2027-06-30')).toMatchObject({ id: 'first', isFirst: true });
    expect(pickRuleInForce(rows, '2028-01-01')).toMatchObject({ id: 'later', isFirst: false });
  });

  it('finds none before the first rule or after one FIN-02 ended', () => {
    expect(pickRuleInForce(rows, '2026-12-31')).toBeNull();
    expect(pickRuleInForce([rowOf({ effectiveTo: '2027-03-31' })], '2027-04-01')).toBeNull();
  });

  it('tells a rule that gave a number', () => {
    const locked = [rowOf({ lockedAt: new Date('2027-01-02T00:00:00Z') })];

    expect(pickRuleInForce(locked, '2027-02-01')).toMatchObject({ isLocked: true });
  });
});

describe('pickDocumentRule', () => {
  it('gives no number to a document caught up from before Finny (QT-10 k)', () => {
    expect(pickDocumentRule([], SUGGESTION, '2026-12-31')).toBeNull();
  });

  it('gives no number to a day before the first rule of the type starts (D-05)', () => {
    expect(
      pickDocumentRule([rowOf({ effectiveFrom: '2027-03-01' })], SUGGESTION, '2027-02-28'),
    ).toBeNull();
  });

  it('numbers by the suggestion of the type when the company set no rule (QT-10 d)', () => {
    expect(pickDocumentRule([], SUGGESTION, '2027-01-05')).toEqual({
      id: null,
      prefix: 'PC',
      pattern: '{PREFIX}-{YYYY}-{SEQ}',
      seqLength: 5,
      resetCycle: NumberResetCycle.YEARLY,
      startNumber: 1,
      effectiveFrom: null,
      isFirst: true,
      isLocked: false,
    });
  });

  it('follows the suggested way of a type that resets monthly, its own length first', () => {
    const monthly = { ...SUGGESTION, defaultResetCycle: NumberResetCycle.MONTHLY };

    expect(pickDocumentRule([], monthly, '2027-01-05')).toMatchObject({
      pattern: '{PREFIX}{YY}{MM}/{SEQ}',
      seqLength: 4,
    });
    expect(pickDocumentRule([], { ...monthly, suggestedSeqLength: 6 }, '2027-01-05')).toMatchObject(
      {
        seqLength: 6,
      },
    );
  });

  it('prints no lone separator for a type without a prefix', () => {
    expect(
      pickDocumentRule([], { ...SUGGESTION, defaultPrefix: null }, '2027-01-05'),
    ).toMatchObject({
      prefix: '',
      pattern: '{YYYY}-{SEQ}',
    });
  });

  it('takes the rule in force, and the suggestion in a gap FIN-02 left after it', () => {
    const rows = [rowOf({ effectiveTo: '2027-06-30' })];

    expect(pickDocumentRule(rows, SUGGESTION, '2027-06-30')).toMatchObject({ id: 'rule-1' });
    expect(pickDocumentRule(rows, SUGGESTION, '2027-07-01')).toMatchObject({ id: null });
  });
});

describe('pickEntryRule', () => {
  it('numbers entries as BT-2027-00001 until the company sets its own rule', () => {
    expect(pickEntryRule([], '2027-01-05')).toBe(DEFAULT_ENTRY_NUMBERING);
    expect(pickEntryRule([rowOf({ prefix: 'NK' })], '2027-01-05')).toMatchObject({ prefix: 'NK' });
  });
});

describe('composeCycle', () => {
  it('keys a yearly cycle by the fiscal year holding the day', () => {
    expect(composeCycle(NumberResetCycle.YEARLY, '2027-03-15', FY2027)).toEqual({
      key: '2027',
      year: 2027,
      month: 3,
      firstDay: '2027-01-01',
      lastDay: '2027-12-31',
    });
  });

  it('prints the year of a fiscal year that is not the calendar one (FIN-02 QT-71 c)', () => {
    const fiscal = { id: 'fy', year: 2028, startDate: '2027-04-01', endDate: '2028-03-31' };

    expect(composeCycle(NumberResetCycle.YEARLY, '2027-05-02', fiscal)).toMatchObject({
      key: '2028',
      year: 2028,
    });
  });

  it('keys a monthly cycle by the month of the day', () => {
    expect(composeCycle(NumberResetCycle.MONTHLY, '2027-02-10', FY2027)).toMatchObject({
      key: '2027-02',
      firstDay: '2027-02-01',
      lastDay: '2027-02-28',
    });
  });

  it('keeps one cycle for a sequence that never starts again', () => {
    expect(composeCycle(NumberResetCycle.NEVER, '2027-02-10', FY2027)).toMatchObject({
      key: 'ALL',
      firstDay: null,
    });
  });

  it('checks a number typed without a rule in the calendar year of the day (M-07)', () => {
    expect(composeCycle(null, '2026-11-03', null)).toMatchObject({ key: '2026', year: 2026 });
  });
});

describe('composeOpeningLastIssued', () => {
  const cycle2027 = composeCycle(NumberResetCycle.YEARLY, '2027-05-01', FY2027);

  it('starts the first cycle of the first rule at its start number', () => {
    const rule = ruleOf({ startNumber: 50, effectiveFrom: '2027-03-01' });

    expect(composeOpeningLastIssued(rule, cycle2027)).toBe(49);
  });

  it('starts at 1 in a later cycle, under a later rule and under a suggestion', () => {
    const fy2028 = { id: 'fy-2028', year: 2028, startDate: '2028-01-01', endDate: '2028-12-31' };
    const cycle2028 = composeCycle(NumberResetCycle.YEARLY, '2028-01-01', fy2028);

    expect(composeOpeningLastIssued(ruleOf({ startNumber: 50 }), cycle2028)).toBe(0);
    expect(composeOpeningLastIssued(ruleOf({ startNumber: 50, isFirst: false }), cycle2027)).toBe(
      0,
    );
    expect(composeOpeningLastIssued(ruleOf({ id: null, startNumber: 50 }), cycle2027)).toBe(0);
  });

  it('starts the one cycle of a NEVER rule at its start number', () => {
    const cycle = composeCycle(NumberResetCycle.NEVER, '2029-01-01', null);
    const rule = ruleOf({ resetCycle: NumberResetCycle.NEVER, startNumber: 125 });

    expect(composeOpeningLastIssued(rule, cycle)).toBe(124);
  });
});

describe('formatSequenceNumber', () => {
  const cycle = composeCycle(NumberResetCycle.YEARLY, '2027-03-15', FY2027);

  it('prints the parts of the pattern and pads the sequence', () => {
    expect(formatSequenceNumber(ruleOf({}), cycle, 12)).toBe('PKT-2027-00012');
    expect(formatSequenceNumber(DEFAULT_ENTRY_NUMBERING, cycle, 1)).toBe('BT-2027-00001');
  });

  it('prints the short year and the month of a monthly pattern', () => {
    const monthly = ruleOf({ prefix: 'PC', pattern: '{PREFIX}{YY}{MM}/{SEQ}', seqLength: 4 });
    const march = composeCycle(NumberResetCycle.MONTHLY, '2027-03-15', FY2027);

    expect(formatSequenceNumber(monthly, march, 7)).toBe('PC2703/0007');
  });

  it('grows by a digit past the length of the sequence (FIN-02 QT-70 d)', () => {
    expect(formatSequenceNumber(ruleOf({ seqLength: 3 }), cycle, 1000)).toBe('PKT-2027-1000');
  });

  it('refuses a pattern without the sequence', () => {
    expect(() => formatSequenceNumber(ruleOf({ pattern: '{PREFIX}-{YYYY}' }), cycle, 1)).toThrow();
  });
});

describe('readSequenceNumber', () => {
  const cycle = composeCycle(NumberResetCycle.YEARLY, '2027-03-15', FY2027);
  const rule = ruleOf({});

  it('reads the place of a number of the same shape', () => {
    expect(readSequenceNumber(rule, cycle, 'PKT-2027-00020')).toBe(20);
    expect(readSequenceNumber(rule, cycle, 'PKT-2027-123456')).toBe(123456);
  });

  it.each(['UNC-0125', 'PKT-2028-00020', 'PKT-2027-0020', 'PKT-2027-000020', 'pkt-2027-00020'])(
    'finds %s of another shape',
    (typed) => {
      expect(readSequenceNumber(rule, cycle, typed)).toBeNull();
    },
  );

  it('reads a pattern whose separators mean something to a regular expression', () => {
    const dotted = ruleOf({ prefix: 'P.C', pattern: '{PREFIX}({YY}).{SEQ}', seqLength: 3 });

    expect(readSequenceNumber(dotted, cycle, 'P.C(27).004')).toBe(4);
    expect(readSequenceNumber(dotted, cycle, 'PxC(27)x004')).toBeNull();
  });
});

describe('isNumberKept (QT-09 c; UC 4.17 bước 6)', () => {
  const { MANUAL, PAYROLL_IMPORT, SOURCE_DOCUMENT, ENTRY_IMPORT } = JournalEntryOrigin;

  it.each<[JournalEntryOrigin, string | null, boolean]>([
    [MANUAL, '2025-07-05', true],
    [MANUAL, null, true],
    [PAYROLL_IMPORT, '2025-07-31', false],
    [PAYROLL_IMPORT, '2027-01-05', false],
    [SOURCE_DOCUMENT, '2027-01-05', false],
    // The number is the one of the old books, until the document is dated after them.
    [ENTRY_IMPORT, '2026-12-31', false],
    [ENTRY_IMPORT, '2027-01-01', true],
    [ENTRY_IMPORT, null, false],
  ])('%s of %s: %s', (origin, documentDate, isKept) => {
    expect(isNumberKept({ origin, documentDate })).toBe(isKept);
  });
});

describe('composeNumberUse (QT-09 c, Bảng 3.4)', () => {
  const holderOf = (
    entryNumber: string,
    partnerIds: string[],
    over: Partial<INumberHolder> = {},
  ): INumberHolder => ({ entryNumber, partnerIds, isGivenBySystem: false, ...over });

  it.each<[string, INumberHolder, string[]]>([
    ['of an entry with one of its partners', holderOf('BT-1', ['a', 'b']), ['c', 'b']],
    ['when it names no partner itself', holderOf('BT-1', ['a']), []],
    ['of an entry that names no partner', holderOf('BT-1', []), ['a']],
    ['when neither names one', holderOf('BT-1', []), []],
    [
      'the system gave, whatever the partners',
      holderOf('BT-1', ['a'], { isGivenBySystem: true }),
      ['b'],
    ],
  ])('refuses an entry the number %s', (_name, holder, partnerIds) => {
    expect(composeNumberUse([holder], { partnerIds })).toEqual({ takenBy: holder, repeats: null });
  });

  it('lets entries of other partners have the number, and tells of the last one posted', () => {
    const last = holderOf('BT-9', ['b']);

    expect(composeNumberUse([last, holderOf('BT-7', ['a'])], { partnerIds: ['c'] })).toEqual({
      takenBy: null,
      repeats: last,
    });
    expect(composeNumberUse([], { partnerIds: ['c'] })).toEqual({ takenBy: null, repeats: null });
  });

  it('finds the one that refuses behind others of other partners', () => {
    const taker = holderOf('BT-7', ['a']);

    expect(composeNumberUse([holderOf('BT-9', ['b']), taker], { partnerIds: ['a'] })).toEqual({
      takenBy: taker,
      repeats: null,
    });
  });

  it('holds an amendment to the partners it brings, not to one it had the number beside', () => {
    const merged = holderOf('BT-7', ['a']);
    const other = holderOf('BT-9', ['b']);
    const amend = (partnerIds: string[]) =>
      composeNumberUse([other, merged], { partnerIds, postedPartnerIds: ['a'] }).takenBy;

    expect(amend(['a'])).toBeNull();
    expect(amend(['a', 'c'])).toBeNull();
    expect(amend(['a', 'b'])).toBe(other);
    expect(amend([])).toBe(other);
  });
});

describe('composeIssuedRange', () => {
  it('gives the numbers that end at the counter', () => {
    expect(composeIssuedRange(3, 3)).toEqual([1, 2, 3]);
    expect(composeIssuedRange(12, 1)).toEqual([12]);
    expect(composeIssuedRange(12, 0)).toEqual([]);
  });
});
