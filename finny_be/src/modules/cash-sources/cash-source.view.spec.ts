import { CashSourceKind, CashSourceStatus, CatalogStatus, UserStatus } from '@prisma/client';
import { TCashSourceRow, toCashSourceView } from './cash-source.view';

const row: TCashSourceRow = {
  id: 's-1',
  companyId: 'hl',
  code: 'TCB-HL',
  name: 'Tiền gửi Techcombank',
  kind: CashSourceKind.BANK,
  bankId: 'tcb',
  bank: { id: 'tcb', shortName: 'Techcombank' },
  walletProvider: null,
  accountNumber: '19031234567890',
  branch: null,
  currencyCode: 'VND',
  currency: { status: CatalogStatus.ACTIVE },
  accountId: 'a-1121',
  account: { id: 'a-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' },
  custodianUserId: 'ktt',
  custodian: { id: 'ktt', name: 'Trần Thị Hạnh', status: UserStatus.ACTIVE },
  minBalance: null,
  maxCashBalance: null,
  confirmationFileId: null,
  confirmationFile: null,
  status: CashSourceStatus.INACTIVE,
  createdAt: new Date('2027-01-05T00:00:00Z'),
  updatedAt: new Date('2027-01-05T00:00:00Z'),
};
const context = {
  seesFullNumber: true,
  pendingKinds: [],
  withdrawableRequestId: null,
  isCustodianResigned: false,
};

describe('toCashSourceView', () => {
  it('E102, R104: says whether the account of the source may still be posted to', () => {
    const usable = { ...context, postableAccountIds: new Set(['a-1121']) };

    expect(toCashSourceView(row, usable).isAccountUsable).toBe(true);
    expect(
      toCashSourceView(row, { ...context, postableAccountIds: new Set(['a-11211']) })
        .isAccountUsable,
    ).toBe(false);
  });

  it('R51e, E103: says whether the currency of the source is in use', () => {
    const usable = { ...context, postableAccountIds: new Set(['a-1121']) };
    const stopped = { ...row, currency: { status: CatalogStatus.INACTIVE } };

    expect(toCashSourceView(row, usable).isCurrencyActive).toBe(true);
    expect(toCashSourceView(stopped, usable).isCurrencyActive).toBe(false);
  });
});
