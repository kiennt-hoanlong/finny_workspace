import {
  EAccountingPolicyKey,
  EApiErrorCode,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
  POLICY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import {
  composeStoredValue,
  composeSuggestedChoices,
  findApplyRefusal,
  findChoiceErrors,
  IStoredChoice,
  toPolicyValue,
} from './policy.rules';

const { FixedAssetThreshold, ToolAllocationMaxMonths, SettlementRate } = EAccountingPolicyKey;

const atLaw = { value: '36', legalBasis: 'NĐ 320', regulationId: null, reason: null };
const field = (name: string, code: EApiErrorCode) => ({ field: name, code, mentions: [] });

describe('accounting policy rules (FIN-02 UC 4.7, QT-35)', () => {
  describe('isPolicyValueAtLaw (issue #26)', () => {
    it('E10: text equal but for spaces and case is the value by law', () => {
      expect(isPolicyValueAtLaw(SettlementRate, '  đích danh   TỪNG khoản ')).toBe(true);
    });

    it('H16: other text is not', () => {
      expect(isPolicyValueAtLaw(SettlementRate, 'Bình quân')).toBe(false);
    });

    it('E11: a number is compared as a number', () => {
      expect(isPolicyValueAtLaw(ToolAllocationMaxMonths, '036')).toBe(true);
      expect(isPolicyValueAtLaw(ToolAllocationMaxMonths, '24')).toBe(false);
    });
  });

  describe('findChoiceErrors', () => {
    it('H13: the value by law needs neither regulation nor reason', () => {
      expect(findChoiceErrors(ToolAllocationMaxMonths, atLaw)).toEqual([]);
    });

    it('H14: another value with a regulation and a reason passes', () => {
      expect(
        findChoiceErrors(ToolAllocationMaxMonths, {
          ...atLaw,
          value: '24',
          regulationId: 'qc-1',
          reason: 'Công cụ dùng không quá 2 năm',
        }),
      ).toEqual([]);
    });

    it('R22, R23 (5a, 5e): another value without regulation and reason, both at once', () => {
      expect(
        findChoiceErrors(ToolAllocationMaxMonths, { ...atLaw, value: '24', reason: '  ' }),
      ).toEqual([
        field('regulationId', EApiErrorCode.PolicyRegulationRequired),
        field('reason', EApiErrorCode.PolicyReasonRequired),
      ]);
    });

    it.each([
      ['off the law', '24'],
      ['at the law', '36'],
    ])('US-04 R102: a reason over 1.000 characters, the value %s', (_case, value) => {
      const errorsOf = (length: number) =>
        findChoiceErrors(ToolAllocationMaxMonths, {
          ...atLaw,
          value,
          regulationId: 'qc-1',
          reason: 'a'.repeat(length),
        });

      expect(errorsOf(1001)).toEqual([field('reason', EApiErrorCode.PolicyReasonTooLong)]);
      expect(errorsOf(1000)).toEqual([]);
    });

    it('R24 (5c): a choice without legal basis', () => {
      expect(findChoiceErrors(ToolAllocationMaxMonths, { ...atLaw, legalBasis: ' ' })).toEqual([
        field('legalBasis', EApiErrorCode.PolicyLegalBasisRequired),
      ]);
    });

    it.each(['0', '37', '1,5', '1.5', 'mười', ''])('R26: months %p are refused', (value) => {
      expect(findChoiceErrors(ToolAllocationMaxMonths, { ...atLaw, value })).toEqual([
        field('value', EApiErrorCode.PolicyMonthsOutOfRange),
      ]);
    });

    it.each(['1', '36'])('E11: months %p are taken', (value) => {
      const errors = findChoiceErrors(ToolAllocationMaxMonths, {
        ...atLaw,
        value,
        regulationId: 'qc-1',
        reason: 'Lý do',
      });
      expect(errors).toEqual([]);
    });

    it.each(['0', '-1', '1,5', 'ba mươi triệu'])('R27: amount %p is refused', (value) => {
      expect(findChoiceErrors(FixedAssetThreshold, { ...atLaw, value })).toEqual([
        field('value', EApiErrorCode.PolicyAmountNotPositive),
      ]);
    });

    it('E12: an amount of 1 dong is taken', () => {
      expect(
        findChoiceErrors(FixedAssetThreshold, {
          ...atLaw,
          value: '1',
          regulationId: 'qc-1',
          reason: 'Lý do',
        }),
      ).toEqual([]);
    });

    it('R69: a value over 500 characters is told so, of any kind; 500 pass', () => {
      const long = '9'.repeat(POLICY_TEXT_MAX_LENGTH + 1);
      const longest = ` ${'a'.repeat(POLICY_TEXT_MAX_LENGTH)} `;
      const offLaw = { ...atLaw, regulationId: 'qc-1', reason: 'Lý do' };

      expect(findChoiceErrors(SettlementRate, { ...offLaw, value: long })).toEqual([
        field('value', EApiErrorCode.PolicyValueTooLong),
      ]);
      expect(findChoiceErrors(FixedAssetThreshold, { ...offLaw, value: long })).toEqual([
        field('value', EApiErrorCode.PolicyValueTooLong),
      ]);
      expect(findChoiceErrors(SettlementRate, { ...offLaw, value: longest })).toEqual([]);
    });

    it.each([
      ['13 digits, the most an amount of the books has', '9999999999999', []],
      ['zeros before it', '00000000000000020000000', []],
      ['14 digits', '10000000000000', [field('value', EApiErrorCode.PolicyValueTooLong)]],
      ['400 digits', '9'.repeat(400), [field('value', EApiErrorCode.PolicyValueTooLong)]],
    ])('R59: an amount of %s', (_case, value, errors) => {
      const offLaw = { ...atLaw, regulationId: 'qc-1', reason: 'Lý do' };

      expect(findChoiceErrors(FixedAssetThreshold, { ...offLaw, value })).toEqual(errors);
    });

    it('R28: an empty text is a missing value', () => {
      expect(findChoiceErrors(SettlementRate, { ...atLaw, value: ' ' })).toEqual([
        field('value', EApiErrorCode.FieldRequired),
      ]);
    });
  });

  describe('composeStoredValue', () => {
    it('keeps numbers without leading zeros and text without outer spaces', () => {
      expect(composeStoredValue(ToolAllocationMaxMonths, ' 024 ')).toBe('24');
      expect(composeStoredValue(SettlementRate, '  Đích danh ')).toBe('Đích danh');
    });
  });

  describe('composeSuggestedChoices (Lựa chọn bước 3)', () => {
    it('H10: without an applied previous year, the 11 values by law, in screen order', () => {
      const suggested = composeSuggestedChoices(null);
      expect(suggested.map((choice) => choice.key)).toEqual(
        POLICY_DEFINITIONS.map((item) => item.key),
      );
      expect(suggested[4]).toEqual({
        key: FixedAssetThreshold,
        value: '30000000',
        legalBasis: 'Thông tư 45/2013/TT-BTC Điều 3',
        regulationId: null,
        reason: null,
      });
    });

    it('H12: the previous year lends its value, basis and regulation', () => {
      const previous: IStoredChoice[] = [
        {
          key: ToolAllocationMaxMonths,
          value: '24',
          legalBasis: 'QC riêng',
          regulationId: 'qc-1',
          reason: 'Lý do',
        },
      ];
      const suggested = composeSuggestedChoices(previous);
      expect(suggested.find((choice) => choice.key === ToolAllocationMaxMonths)).toEqual(
        previous[0],
      );
      expect(suggested).toHaveLength(POLICY_DEFINITIONS.length);
    });
  });

  describe('findApplyRefusal', () => {
    it('H11: values by law apply', () => {
      expect(findApplyRefusal(composeSuggestedChoices(null))).toBeNull();
    });

    it('R25 (5a): another value without a regulation does not', () => {
      const choices = composeSuggestedChoices([
        {
          key: ToolAllocationMaxMonths,
          value: '24',
          legalBasis: 'x',
          regulationId: null,
          reason: 'y',
        },
      ]);
      expect(findApplyRefusal(choices)).toBe(EApiErrorCode.PolicyRegulationRequired);
    });
  });

  describe('toPolicyValue (QT-36 f)', () => {
    it('H17: the two numbers come out as numbers, the rest as text', () => {
      expect(toPolicyValue(FixedAssetThreshold, '30000000')).toBe(30_000_000);
      expect(toPolicyValue(SettlementRate, 'Đích danh từng khoản')).toBe('Đích danh từng khoản');
    });
  });
});
