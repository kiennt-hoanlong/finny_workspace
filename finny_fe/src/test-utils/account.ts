import {
  EAccountTermSplit,
  EAccountType,
  EBalanceNature,
  ECatalogStatus,
  EManualControlLevel,
} from '@finny/shared';

import type { IAccountView } from '@finny/shared';

/** An account for tests: 6417 under 641, shared, active, postable. */
export const makeAccount = (overrides: Partial<IAccountView> = {}): IAccountView => ({
  id: 'a-6417',
  code: '6417',
  name: 'Chi phí dịch vụ mua ngoài',
  nameEn: null,
  parentId: 'a-641',
  level: 2,
  type: EAccountType.Expense,
  balanceNature: EBalanceNature.Debit,
  tracksPartner: false,
  tracksForeignCurrency: false,
  requiresEmployee: false,
  requiresDepartment: true,
  requiresProject: false,
  requiresExpenseItem: true,
  requiresCashSource: false,
  isForeignMonetaryItem: false,
  postingLocked: false,
  manualControlLevel: EManualControlLevel.Sensitive,
  status: ECatalogStatus.Active,
  termSplit: EAccountTermSplit.None,
  balanceBySubAccount: false,
  dueDateSource: null,
  isOwn: false,
  isPostable: true,
  updatedAt: '2026-12-16T00:00:00.000Z',
  ...overrides,
});

/** 1122: money in a foreign currency, out of a fund source such as VCB02 of the lookups. */
export const foreignCashAccountFixture = makeAccount({
  id: 'acc-1122',
  code: '1122',
  name: 'Tiền gửi ngân hàng ngoại tệ',
  type: EAccountType.Asset,
  requiresDepartment: false,
  requiresExpenseItem: false,
  requiresCashSource: true,
  tracksForeignCurrency: true,
  isForeignMonetaryItem: true,
});
