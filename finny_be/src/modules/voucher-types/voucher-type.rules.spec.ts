import {
  DEFAULT_SUGGESTED_PATTERN,
  EApiErrorCode,
  ECatalogStatus,
  ENumberingIssue,
  ENumberingPart,
  ENumberResetCycle,
  ERetentionPeriod,
  EVoucherTypeStatusFilter,
  IVoucherTypeInput,
} from '@finny/shared';
import {
  composeRegulationWarning,
  composeStoredVoucherType,
  findVoucherTypeRefusal,
  IStoredVoucherTypeFacts,
  isSameVoucherCode,
  isTurningCustomFormOn,
  matchesVoucherTypeQuery,
  nextRequiredSince,
  isSuggestionChanged,
} from './voucher-type.rules';

const input: IVoucherTypeInput = {
  code: 'GBN',
  name: 'Giấy báo nợ',
  defaultPrefix: 'GBN',
  moduleCode: null,
  tt99FormNo: null,
  isCustomForm: false,
  retention: ERetentionPeriod.TenYears,
  isDirectPosting: true,
  defaultResetCycle: ENumberResetCycle.Yearly,
  suggestedPattern: null,
  suggestedSeqLength: null,
};

const paymentVoucher: IStoredVoucherTypeFacts = {
  code: 'PC',
  name: 'Phiếu chi',
  retention: ERetentionPeriod.TenYears,
  isCustomForm: false,
  isSystem: false,
  isUsed: true,
  hasDocuments: true,
};

const refusal = (
  draft: Partial<IVoucherTypeInput>,
  stored: IStoredVoucherTypeFacts | null = null,
  isCodeTaken = false,
) => findVoucherTypeRefusal({ ...input, ...draft }, stored, isCodeTaken);

describe('voucher type rules (FIN-02 UC 4.10)', () => {
  describe('composeStoredVoucherType', () => {
    it('H02: an empty pattern and length are saved as the defaults (QT-43 d)', () => {
      expect(composeStoredVoucherType(input)).toMatchObject({
        suggestedPattern: DEFAULT_SUGGESTED_PATTERN,
        suggestedSeqLength: 5,
      });
    });

    it('keeps a pattern and a length of its own, and trims the code and name', () => {
      expect(
        composeStoredVoucherType({
          ...input,
          code: ' GBN ',
          name: ' Giấy báo nợ ',
          suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
          suggestedSeqLength: 4,
        }),
      ).toMatchObject({
        code: 'GBN',
        name: 'Giấy báo nợ',
        suggestedPattern: '{PREFIX}{YY}{MM}/{SEQ}',
        suggestedSeqLength: 4,
      });
    });
  });

  describe('findVoucherTypeRefusal', () => {
    it('accepts a valid new type (H02) and the boundaries of E01, E02', () => {
      expect(refusal({})).toBeNull();
      expect(refusal({ suggestedSeqLength: 3 })).toBeNull();
      expect(refusal({ suggestedSeqLength: 10 })).toBeNull();
    });

    it('3a: the code is taken (R01), before 3g; a locked code first', () => {
      expect(refusal({ name: '' }, null, true)).toEqual({
        code: EApiErrorCode.VoucherTypeCodeTaken,
        mentions: ['GBN'],
      });
      expect(refusal({ code: 'PT' }, paymentVoucher, true)?.code).toBe(
        EApiErrorCode.VoucherTypeFieldLocked,
      );
    });

    it('3g: no name, or only spaces (R03)', () => {
      expect(refusal({ name: '' })?.code).toBe(EApiErrorCode.VoucherTypeNameRequired);
      expect(refusal({ name: '   ' })?.code).toBe(EApiErrorCode.VoucherTypeNameRequired);
    });

    it('3c: no retention (R05), after 3g', () => {
      expect(refusal({ retention: null })?.code).toBe(EApiErrorCode.VoucherTypeRetentionRequired);
      expect(refusal({ retention: null, name: '' })?.code).toBe(
        EApiErrorCode.VoucherTypeNameRequired,
      );
    });

    it('3h: a type with documents never shortens its retention (E04, R10)', () => {
      const permanent = { ...paymentVoucher, retention: ERetentionPeriod.Permanent };
      expect(refusal({ code: 'PC', retention: ERetentionPeriod.TenYears }, permanent)).toEqual({
        code: EApiErrorCode.VoucherTypeRetentionReduced,
        mentions: ['Phiếu chi', ERetentionPeriod.Permanent],
      });
      // R10: 3h comes before 3i.
      expect(
        refusal(
          { code: 'PC', retention: ERetentionPeriod.FiveYears, isDirectPosting: false },
          paymentVoucher,
        )?.code,
      ).toBe(EApiErrorCode.VoucherTypeRetentionReduced);
    });

    it('3h: a longer retention, or a shorter one of a type with no documents (E05)', () => {
      expect(refusal({ code: 'PC', retention: ERetentionPeriod.Permanent }, paymentVoucher)).toBe(
        null,
      );
      expect(
        refusal(
          { code: 'TU', retention: ERetentionPeriod.FiveYears, isDirectPosting: false },
          { ...paymentVoucher, code: 'TU', isUsed: false, hasDocuments: false },
        ),
      ).toBeNull();
    });

    it('3i: five years for a type used directly for the books (R09)', () => {
      expect(refusal({ retention: ERetentionPeriod.FiveYears })).toEqual({
        code: EApiErrorCode.VoucherTypeRetentionTooShort,
        mentions: ['Giấy báo nợ'],
      });
      expect(refusal({ retention: ERetentionPeriod.FiveYears, isDirectPosting: false })).toBeNull();
    });

    it('3d: the suggested numbering breaks 4.17 (R11 to R15)', () => {
      const issue = (draft: Partial<IVoucherTypeInput>) => refusal(draft);
      expect(issue({ suggestedPattern: '{PREFIX}{YYYY}' })).toEqual({
        code: EApiErrorCode.VoucherTypeNumberingInvalid,
        mentions: [ENumberingIssue.SequenceMissing],
      });
      expect(issue({ suggestedPattern: '{PREFIX}-{SEQ}' })?.mentions).toEqual([
        ENumberingIssue.YearMissing,
      ]);
      expect(
        issue({
          suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
          defaultResetCycle: ENumberResetCycle.Monthly,
        })?.mentions,
      ).toEqual([ENumberingIssue.MonthMissing]);
      expect(issue({ defaultPrefix: null })?.mentions).toEqual([ENumberingIssue.PrefixMissing]);
      expect(issue({ suggestedSeqLength: 2 })?.mentions).toEqual([
        ENumberingIssue.LengthOutOfRange,
      ]);
      expect(issue({ suggestedSeqLength: 11 })?.mentions).toEqual([
        ENumberingIssue.LengthOutOfRange,
      ]);
      expect(issue({ suggestedPattern: '{SEQ}-{YYYY}-{SEQ}' })?.mentions).toEqual([
        ENumberingIssue.PartRepeated,
        ENumberingPart.Sequence,
      ]);
    });

    it('3i comes before 3d', () => {
      expect(refusal({ retention: ERetentionPeriod.FiveYears, suggestedSeqLength: 2 })?.code).toBe(
        EApiErrorCode.VoucherTypeRetentionTooShort,
      );
    });

    it('QT-02: the code of a used type is locked (R06)', () => {
      expect(refusal({ code: 'PC1' }, paymentVoucher)).toEqual({
        code: EApiErrorCode.VoucherTypeFieldLocked,
        mentions: ['code'],
      });
      expect(refusal({ code: ' PC ' }, paymentVoucher)).toBeNull();
      expect(refusal({ code: 'PT1' }, { ...paymentVoucher, isUsed: false })).toBeNull();
    });

    it('QT-45 c: Phiếu kế toán keeps its code and its custom form (E09)', () => {
      const pkt = {
        ...paymentVoucher,
        code: 'PKT',
        name: 'Phiếu kế toán',
        isSystem: true,
        isCustomForm: true,
        isUsed: false,
      };
      expect(refusal({ code: 'PKT', isCustomForm: false }, pkt)).toEqual({
        code: EApiErrorCode.VoucherTypeFieldLocked,
        mentions: ['isCustomForm'],
      });
      expect(refusal({ code: 'PKT2', isCustomForm: true }, pkt)?.mentions).toEqual(['code']);
      expect(
        refusal(
          {
            code: 'PKT',
            isCustomForm: true,
            defaultPrefix: 'PKT',
            retention: ERetentionPeriod.Permanent,
          },
          pkt,
        ),
      ).toBeNull();
    });
  });

  describe('isSameVoucherCode', () => {
    it('3a: compares trimmed and case aside (R01)', () => {
      expect(isSameVoucherCode('pc', 'PC')).toBe(true);
      expect(isSameVoucherCode(' PC ', 'PC')).toBe(true);
      expect(isSameVoucherCode('PC1', 'PC')).toBe(false);
    });
  });

  describe('isTurningCustomFormOn', () => {
    it('QT-45 c: only from No to Yes, a new type with Yes included (H05, E08)', () => {
      expect(isTurningCustomFormOn(true, null)).toBe(true);
      expect(isTurningCustomFormOn(true, false)).toBe(true);
      expect(isTurningCustomFormOn(true, true)).toBe(false);
      expect(isTurningCustomFormOn(false, null)).toBe(false);
    });
  });

  describe('composeRegulationWarning', () => {
    const lacking = [
      { id: 'hl', name: 'Hoàn Long' },
      { id: 'cx', name: 'Công ty X' },
    ];

    it('H05: names the companies the caller views, counts the others', () => {
      expect(composeRegulationWarning(lacking, new Set(['hl', 'md']))).toEqual(['1', 'Hoàn Long']);
    });

    it('E06: every company named when the caller views them all', () => {
      expect(composeRegulationWarning(lacking, new Set(['hl', 'cx']))).toEqual([
        '0',
        'Hoàn Long',
        'Công ty X',
      ]);
    });

    it('E07: no warning when no company lacks one', () => {
      expect(composeRegulationWarning([], new Set(['hl']))).toBeNull();
    });
  });

  describe('nextRequiredSince', () => {
    it('QT-46 e: today when turned on, kept while on, cleared when off', () => {
      expect(nextRequiredSince(null, true, '2026-12-21')).toBe('2026-12-21');
      expect(
        nextRequiredSince({ attachmentRequired: false, requiredSince: null }, true, '2026-12-21'),
      ).toBe('2026-12-21');
      expect(
        nextRequiredSince(
          { attachmentRequired: true, requiredSince: '2026-12-01' },
          true,
          '2026-12-21',
        ),
      ).toBe('2026-12-01');
      expect(
        nextRequiredSince({ attachmentRequired: true, requiredSince: null }, true, '2026-12-21'),
      ).toBeNull();
      expect(
        nextRequiredSince(
          { attachmentRequired: true, requiredSince: '2026-12-01' },
          false,
          '2026-12-21',
        ),
      ).toBeNull();
      expect(nextRequiredSince(null, false, '2026-12-21')).toBeNull();
    });
  });

  describe('matchesVoucherTypeQuery', () => {
    const pc = {
      code: 'PC',
      name: 'Phiếu chi',
      moduleCode: null,
      status: ECatalogStatus.Active,
    };

    it('E03: finds by code or name, marks and case aside', () => {
      expect(matchesVoucherTypeQuery(pc, { search: 'phieu chi' })).toBe(true);
      expect(matchesVoucherTypeQuery(pc, { search: 'PHIẾU' })).toBe(true);
      expect(matchesVoucherTypeQuery(pc, { search: 'pc' })).toBe(true);
      expect(matchesVoucherTypeQuery(pc, { search: 'khong co loai nay' })).toBe(false);
    });

    it('bước 1: Đang dùng by default, ALL keeps both', () => {
      const stopped = { ...pc, status: ECatalogStatus.Inactive };
      expect(matchesVoucherTypeQuery(stopped, {})).toBe(false);
      expect(matchesVoucherTypeQuery(stopped, { status: EVoucherTypeStatusFilter.Inactive })).toBe(
        true,
      );
      expect(matchesVoucherTypeQuery(stopped, { status: EVoucherTypeStatusFilter.All })).toBe(true);
      expect(matchesVoucherTypeQuery(pc, { status: EVoucherTypeStatusFilter.Inactive })).toBe(
        false,
      );
    });

    it('kiểm thêm 2: by module; a type with none is not under FIN-13', () => {
      expect(matchesVoucherTypeQuery(pc, { moduleCode: 'FIN-13' })).toBe(false);
      expect(
        matchesVoucherTypeQuery({ ...pc, moduleCode: 'FIN-13' }, { moduleCode: 'FIN-13' }),
      ).toBe(true);
    });
  });
});

describe('isSuggestionChanged (3e)', () => {
  const before = {
    defaultPrefix: 'PC',
    defaultResetCycle: ENumberResetCycle.Yearly,
    suggestedPattern: '{PREFIX}-{YYYY}-{SEQ}',
    suggestedSeqLength: 5,
  };

  it('sees a change of any of the four values of the suggestion', () => {
    expect(isSuggestionChanged(before, { ...before, suggestedSeqLength: 6 })).toBe(true);
    expect(isSuggestionChanged(before, { ...before, defaultPrefix: 'PCX' })).toBe(true);
  });

  it('sees no change when they stay', () => {
    expect(isSuggestionChanged(before, { ...before })).toBe(false);
  });
});
