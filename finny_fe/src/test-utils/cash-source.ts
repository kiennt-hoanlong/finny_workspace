import {
  EApprovalRequestKind,
  EApprovalRequestStatus,
  EApprovalTargetType,
  ECashSourceKind,
  ECashSourceStatus,
  ECatalogStatus,
} from '@finny/shared';

import { hoanLongFixture } from './msw/fixtures';

import type { IApprovalRequest, ICashSource, ICashSourceOptions, ICurrency } from '@finny/shared';

/** A currency for tests: VND, the base currency, seeded with no decimals. */
export const makeCurrency = (overrides: Partial<ICurrency> = {}): ICurrency => ({
  code: 'VND',
  name: 'Đồng Việt Nam',
  decimals: 0,
  isBase: true,
  status: ECatalogStatus.Active,
  isUsed: true,
  updatedAt: '2027-01-12T03:05:00.000Z',
  ...overrides,
});

/** A cash source for tests: VCB-HL, a bank account of Hoàn Long in VND on 1121, confirmed. */
export const makeCashSource = (overrides: Partial<ICashSource> = {}): ICashSource => ({
  id: 'cs-vcb',
  code: 'VCB-HL',
  name: 'Tiền gửi Vietcombank Hoàn Long',
  kind: ECashSourceKind.Bank,
  bank: { id: 'bank-vcb', shortName: 'Vietcombank' },
  walletProvider: null,
  accountNumber: '0071000123456',
  isAccountNumberMasked: false,
  branch: 'Hà Nội',
  currencyCode: 'VND',
  account: { id: 'a-1121', code: '1121', name: 'Tiền gửi ngân hàng VND' },
  custodian: { id: 'u-ktt', fullName: 'Trần Thị Hạnh' },
  minBalance: null,
  maxCashBalance: null,
  confirmationFile: { id: 'f-vcb', fileName: 'xac-nhan-mo-tk-vcb.pdf', sizeBytes: 1024 },
  status: ECashSourceStatus.Active,
  isMissingFile: false,
  needsCustodianChange: false,
  pendingKinds: [],
  withdrawableRequestId: null,
  isConfirmed: true,
  isAccountUsable: true,
  isCurrencyActive: true,
  updatedAt: '2027-01-12T03:05:00.000Z',
  ...overrides,
});

/** What "Thêm nguồn tiền" opens with at Hoàn Long: 111, 112 under "Gợi ý", the chief accountant. */
export const cashSourceOptionsFixture: ICashSourceOptions = {
  accounts: [
    { id: 'a-1111', code: '1111', name: 'Tiền Việt Nam', isSuggested: true },
    { id: 'a-1121', code: '1121', name: 'Tiền gửi ngân hàng VND', isSuggested: true },
    { id: 'a-131', code: '131', name: 'Phải thu của khách hàng', isSuggested: false },
  ],
  custodians: [
    { id: 'u-ktt', fullName: 'Trần Thị Hạnh' },
    { id: 'u-tq', fullName: 'Lê Thu Hà' },
  ],
  defaultCustodianId: 'u-ktt',
};

/** A request to the CEO for tests: the creation of VCB-HL, waiting, decided by the viewer. */
export const makeApprovalRequest = (
  overrides: Partial<IApprovalRequest> = {},
): IApprovalRequest => ({
  id: 'ar-1',
  company: { id: hoanLongFixture.id, code: hoanLongFixture.code, name: hoanLongFixture.name },
  kind: EApprovalRequestKind.CashSourceCreate,
  targetType: EApprovalTargetType.CashSource,
  targetLabel: 'VCB-HL',
  targetId: 'cs-vcb',
  changes: [
    { field: 'code', before: null, after: 'VCB-HL' },
    { field: 'kind', before: null, after: ECashSourceKind.Bank },
  ],
  reason: 'Mở tài khoản nhận tiền khách hàng',
  evidenceFiles: [{ id: 'f-1', fileName: 'quyet-dinh-mo-tk.pdf' }],
  requester: { id: 'u-ktt', fullName: 'Trần Thị Hạnh' },
  requestedAt: '2027-01-05T01:40:00.000Z',
  status: EApprovalRequestStatus.Pending,
  decidedBy: null,
  decidedAt: null,
  decisionNote: null,
  isCompanyInactive: false,
  rights: { canDecide: true, canWithdraw: false },
  ...overrides,
});
