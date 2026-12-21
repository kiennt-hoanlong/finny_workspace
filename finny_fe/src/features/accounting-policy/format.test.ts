import { EAccountingPolicyKey } from '@finny/shared';

import { toPolicyInputValue } from './format';

const { FixedAssetThreshold, SettlementRate } = EAccountingPolicyKey;

describe('toPolicyInputValue (issue #26)', () => {
  it('H15: dots between groups of three digits are dropped', () => {
    expect(toPolicyInputValue(FixedAssetThreshold, '50.000.000')).toBe('50000000');
    expect(toPolicyInputValue(FixedAssetThreshold, '30000000')).toBe('30000000');
  });

  it('R27 (M12): any other dot is kept, so the backend refuses it', () => {
    expect(toPolicyInputValue(FixedAssetThreshold, '1.5')).toBe('1.5');
    expect(toPolicyInputValue(FixedAssetThreshold, '1.50.000')).toBe('1.50.000');
  });

  it('text is sent as typed', () => {
    expect(toPolicyInputValue(SettlementRate, 'Đích danh. Từng khoản')).toBe(
      'Đích danh. Từng khoản',
    );
  });
});
