import { ECashFlowClassification, ECatalogStatus, EEntryAmountMethod } from '@finny/shared';

import type { ISampleEntry } from '@finny/shared';

/** A sample transaction for tests: NV060, added by a user, in use, two lines. */
export const makeSampleEntry = (overrides: Partial<ISampleEntry> = {}): ISampleEntry => ({
  id: 'se-nv060',
  code: 'NV060',
  name: 'Trả tiền thuê kho',
  voucherType: { id: 'vt-pc', code: 'PC', name: 'Phiếu chi' },
  expenseItem: null,
  description: 'Trả tiền thuê kho hằng tháng',
  keywords: 'thuê kho',
  isSeeded: false,
  isUsed: false,
  status: ECatalogStatus.Active,
  lines: [
    {
      lineNo: 1,
      debitAccount: { id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' },
      creditAccount: { id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' },
      amountMethod: EEntryAmountMethod.GoodsAmount,
      description: null,
    },
    {
      lineNo: 2,
      debitAccount: { id: 'acc-1331', code: '1331', name: 'Thuế GTGT được khấu trừ' },
      creditAccount: { id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' },
      amountMethod: EEntryAmountMethod.VatAmount,
      description: null,
    },
  ],
  cashFlowTargets: [
    {
      classification: ECashFlowClassification.Classified,
      indicator: { id: 'rl-02', code: '02', name: 'Tiền chi trả cho người cung cấp' },
    },
  ],
  updatedAt: '2026-12-20T08:00:00.000Z',
  ...overrides,
});
