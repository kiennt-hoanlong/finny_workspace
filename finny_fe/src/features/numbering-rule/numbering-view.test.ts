import {
  ENumberingChoiceStatus,
  ENumberingIssue,
  ENumberingPart,
  ENumberResetCycle,
  formatDocumentNumber,
} from '@finny/shared';

import {
  composeChangeSampleNumber,
  composeNumberingWays,
  composeSampleNumber,
  findRepeatedPart,
  getChangeDefaultDate,
  getNumberingIssueField,
  getNumberingIssueKey,
  getNumberingRowActions,
  getNumberingYear,
  getPatternWordKeys,
  isEffectiveDateFixed,
  isStartNumberFixed,
} from './numbering-view';

import type { INumberingRow, INumberingRuleView } from '@finny/shared';

const STAMP = { year: 2027, month: 1 };
const { Yearly, Monthly, Never } = ENumberResetCycle;

const makeRule = (overrides: Partial<INumberingRuleView> = {}): INumberingRuleView => ({
  id: 'r-1',
  prefix: 'PT',
  pattern: '{PREFIX}-{YYYY}-{SEQ}',
  seqLength: 5,
  resetCycle: Yearly,
  startNumber: 1,
  effectiveFrom: '2027-01-01',
  effectiveTo: null,
  choiceStatus: ENumberingChoiceStatus.Custom,
  isLocked: false,
  sampleNumber: 'PT-2027-00001',
  ...overrides,
});

const makeRow = (rules: INumberingRuleView[], isJournal = false): INumberingRow => ({
  voucherType: isJournal ? null : { id: 't-pt', code: 'PT', name: 'Phiếu thu' },
  rules,
  lastIssuedNumber: null,
  lastIssued: null,
});

describe('numbering-view', () => {
  it('H21 gives the three ways of Bảng 4.17b, the type suggestion first', () => {
    const ways = composeNumberingWays({
      defaultPrefix: 'PC',
      defaultResetCycle: Yearly,
      suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
      suggestedSeqLength: 5,
    });

    expect(
      ways.map(({ resetCycle, isDefault, format }) => [
        resetCycle,
        isDefault,
        formatDocumentNumber(format, STAMP, 1),
      ]),
    ).toEqual([
      [Yearly, true, 'PC-2027-00001'],
      [Monthly, false, 'PC2701/0001'],
      [Never, false, 'PC-000001'],
    ]);
  });

  it('QT-72 b keeps the own suggestion of a monthly type first', () => {
    const ways = composeNumberingWays({
      defaultPrefix: 'BL',
      defaultResetCycle: Monthly,
      suggestedPattern: null,
      suggestedSeqLength: null,
    });

    expect(ways.map(({ resetCycle }) => resetCycle)).toEqual([Monthly, Yearly, Never]);
  });

  it('H25 prints the sample at the effective date and start number', () => {
    expect(
      composeSampleNumber(
        {
          prefix: 'GBN',
          pattern: '{YY}{PREFIX}-{SEQ}',
          seqLength: 4,
          resetCycle: Never,
          startNumber: 1,
          effectiveFrom: '2027-01-01',
        },
        '2026-12-21',
        [],
      ),
    ).toBe('27GBN-0001');
  });

  describe('US-21 the year of the fiscal year that holds the day (QT-71 c)', () => {
    const YEARS = [
      { year: 2027, startDate: '2026-04-01', endDate: '2027-03-31' },
      { year: 2028, startDate: '2027-04-01', endDate: '2028-03-31' },
    ];
    const draft = {
      prefix: 'PC',
      pattern: '{PREFIX}{YY}{MM}/{SEQ}',
      seqLength: 4,
      resetCycle: Monthly,
      startNumber: 1,
      effectiveFrom: '2027-05-01',
    };

    it.each([
      ['2026-04-01', 2027],
      ['2027-03-31', 2027],
      ['2027-04-01', 2028],
      ['2028-03-31', 2028],
      ['2026-03-31', 2026],
      ['2030-01-01', 2030],
    ])('%s is of the year %i, the calendar one when no fiscal year holds it', (day, year) => {
      expect(getNumberingYear(day, YEARS)).toBe(year);
    });

    it('E05 prints that year with the month of the day, in both dialogs', () => {
      const row = makeRow([makeRule()]);
      expect(composeSampleNumber(draft, '2026-12-28', YEARS)).toBe('PC2805/0001');
      expect(composeChangeSampleNumber(row, draft, '2026-12-28', YEARS)).toBe('PC2805/0001');
    });

    it('E04 goes by today while the date is empty', () => {
      const undated = { ...draft, effectiveFrom: '' };
      expect(composeSampleNumber(undated, '2026-12-28', YEARS)).toBe('PC2712/0001');
    });
  });

  it('describes a pattern piece by piece', () => {
    expect(getPatternWordKeys('{PREFIX}{YY}{MM}/{SEQ}')).toEqual([
      'word.PREFIX',
      'word.SHORT_YEAR',
      'word.MONTH',
      'separator.slash',
      'word.SEQUENCE',
    ]);
  });

  it('R30 finds the part a pattern would hold twice', () => {
    expect(
      findRepeatedPart(
        [{ kind: 'part', part: ENumberingPart.Year }],
        [{ kind: 'part', part: ENumberingPart.Year }],
      ),
    ).toBe(ENumberingPart.Year);
  });

  it('tells each check under its field, 5h with the part', () => {
    expect(getNumberingIssueField(ENumberingIssue.LengthOutOfRange)).toBe('seqLength');
    expect(getNumberingIssueField(ENumberingIssue.PrefixMissing)).toBe('prefix');
    expect(
      getNumberingIssueKey({ issue: ENumberingIssue.PartRepeated, part: ENumberingPart.Year }),
    ).toBe('numberingRule:issue.PART_REPEATED.YEAR');
  });

  it('H32 goes on counting in Đổi từ ngày when both rules never restart (QT-73 d)', () => {
    const row = {
      ...makeRow([makeRule({ pattern: '{PREFIX}-{SEQ}', seqLength: 6, resetCycle: Never })]),
      lastIssuedNumber: 'PT-000350',
      lastIssued: 350,
    };
    const draft = {
      prefix: 'PT',
      pattern: '{PREFIX}/{SEQ}',
      seqLength: 6,
      resetCycle: Never,
      startNumber: 1,
      effectiveFrom: '2027-02-01',
    };

    expect(composeChangeSampleNumber(row, draft, '2027-01-20', [])).toBe('PT/000351');
    expect(
      composeChangeSampleNumber(
        row,
        { ...draft, pattern: '{PREFIX}/{YYYY}/{SEQ}', resetCycle: Yearly },
        '2027-01-20',
        [],
      ),
    ).toBe('PT/2027/000001');
    expect(composeChangeSampleNumber({ ...row, lastIssued: null }, draft, '2027-01-20', [])).toBe(
      'PT/000001',
    );
    expect(
      composeChangeSampleNumber({ ...row, rules: [makeRule()] }, draft, '2027-01-20', []),
    ).toBe('PT/000001');
  });

  it('fills the date of Đổi từ ngày when the cycle tells it', () => {
    expect(getChangeDefaultDate(Monthly, '2026-12-21')).toBe('2027-01-01');
    expect(getChangeDefaultDate(Never, '2026-12-21')).toBe('2026-12-21');
    expect(getChangeDefaultDate(Yearly, '2026-12-21')).toBe('');
  });

  describe('the buttons of a row', () => {
    const all = { canUpdate: true, canDelete: true };

    it('H21 Thiết lập and Xóa on a stored rule that gave no number', () => {
      const rule = makeRule();
      expect(getNumberingRowActions(makeRow([rule]), all)).toEqual({
        primary: 'setup',
        deletable: rule,
      });
    });

    it('R35 R42 Đổi từ ngày and Xóa on a locked rule, stored or suggested', () => {
      const rule = makeRule({ isLocked: true });
      expect(getNumberingRowActions(makeRow([rule]), all)).toEqual({
        primary: 'changeFromDate',
        deletable: rule,
      });
      const suggestion = makeRule({ id: null, isLocked: true });
      expect(getNumberingRowActions(makeRow([suggestion]), all).deletable).toBe(suggestion);
    });

    it('R42 no Xóa on a locked rule without the Xóa right', () => {
      const row = makeRow([makeRule({ isLocked: true })]);
      const actions = getNumberingRowActions(row, { canUpdate: true, canDelete: false });
      expect(actions).toEqual({ primary: 'changeFromDate', deletable: null });
    });

    it('no Xóa on a suggestion with no row', () => {
      const actions = getNumberingRowActions(makeRow([makeRule({ id: null })]), all);
      expect(actions.deletable).toBeNull();
    });

    it('E16 nothing for a user with View only', () => {
      expect(
        getNumberingRowActions(makeRow([makeRule()]), { canUpdate: false, canDelete: false }),
      ).toEqual({ primary: null, deletable: null });
    });
  });

  it('QT-73 e, QT-75 fixes the start number but on the first rule of a type', () => {
    expect(isStartNumberFixed(makeRow([makeRule()]), false)).toBe(false);
    expect(isStartNumberFixed(makeRow([makeRule()]), true)).toBe(true);
    expect(isStartNumberFixed(makeRow([makeRule()], true), false)).toBe(true);
    expect(isStartNumberFixed(makeRow([makeRule(), makeRule({ isLocked: true })]), false)).toBe(
      true,
    );
  });

  it('QT-73 h fixes the date of the first rule of a row at 01/01/2027', () => {
    expect(isEffectiveDateFixed(makeRow([makeRule({ id: null })]), false)).toBe(true);
    expect(isEffectiveDateFixed(makeRow([makeRule()]), false)).toBe(true);
    expect(isEffectiveDateFixed(makeRow([makeRule()], true), false)).toBe(true);
    expect(isEffectiveDateFixed(makeRow([makeRule(), makeRule({ isLocked: true })]), false)).toBe(
      false,
    );
    expect(isEffectiveDateFixed(makeRow([makeRule({ isLocked: true })]), true)).toBe(false);
  });
});
