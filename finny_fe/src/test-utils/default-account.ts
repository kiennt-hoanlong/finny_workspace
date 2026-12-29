import { ECatalogStatus, EEntryLineRole, EEntrySide } from '@finny/shared';

import type { IDefaultAccount } from '@finny/shared';

/** A default account row for tests: shared, Phiếu chi, any kind, Tiền, Có 1111, in use. */
export const makeDefaultAccount = (overrides: Partial<IDefaultAccount> = {}): IDefaultAccount => ({
  id: 'da-d1',
  company: null,
  voucherType: { id: 'vt-pc', code: 'PC', name: 'Phiếu chi' },
  transactionKind: null,
  lineRole: EEntryLineRole.Cash,
  side: EEntrySide.Credit,
  account: { id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' },
  status: ECatalogStatus.Active,
  updatedAt: '2027-01-12T03:05:00.000Z',
  ...overrides,
});
