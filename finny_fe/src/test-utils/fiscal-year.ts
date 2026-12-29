import { ELockStatus, EPeriodLockConditionCode } from '@finny/shared';

import type {
  IAccountingPeriodListItem,
  IAccountingPeriodRights,
  IFiscalYearDetail,
  IPeriodLockPreview,
} from '@finny/shared';

/** A fiscal year for tests: 2025 of Hoàn Long, the first year, kept on Finny from 07/2025. */
export const makeFiscalYear = (overrides: Partial<IFiscalYearDetail> = {}): IFiscalYearDetail => ({
  id: 'y-2025',
  year: 2025,
  startDate: '2025-01-01',
  endDate: '2025-12-31',
  status: ELockStatus.Open,
  periodCount: 12,
  lockedPeriodCount: 6,
  taxNoticeNo: null,
  taxNoticeDate: null,
  taxNoticeFile: null,
  fsIssuedOn: null,
  fsFile: null,
  isFirstYear: true,
  firstPeriodStart: '2025-07-01',
  areDatesLocked: false,
  isFirstPeriodLocked: false,
  hasEntries: false,
  updatedAt: '2026-12-16T00:00:00.000Z',
  pendingStatementsChange: null,
  replacedFsFiles: [],
  ...overrides,
});

/** What a viewer with View only may do on a period: nothing but "Lịch sử". */
export const NO_PERIOD_RIGHTS: IAccountingPeriodRights = {
  canLock: false,
  canReopen: false,
  reopenNeedsApproval: false,
  canCheckLedger: false,
};

const pad = (value: number): string => String(value).padStart(2, '0');

/** The twelve months of a calendar year, the first `preLocked` of them locked from the start. */
export const makeMonthlyPeriods = (year: number, preLocked = 0): IAccountingPeriodListItem[] =>
  Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const isPreLocked = index < preLocked;
    return {
      id: `p-${year}-${pad(month)}`,
      number: month,
      startDate: `${year}-${pad(month)}-01`,
      endDate: `${year}-${pad(month)}-${pad(lastDay)}`,
      status: isPreLocked ? ELockStatus.Locked : ELockStatus.Open,
      isPreLocked,
      lockedByName: null,
      lockedAt: null,
      ledgerHash: null,
      pendingReopen: null,
      rights: NO_PERIOD_RIGHTS,
    };
  });

/** Every condition of a lock is met: what `GET /accounting-periods/:id/lock-preview` answers. */
export const makeLockPreview = (periodId: string): IPeriodLockPreview => ({
  periodId,
  period: '2027-01',
  companyName: 'Hoàn Long',
  conditions: Object.values(EPeriodLockConditionCode).map((code, index) => ({
    number: index + 1,
    code,
    isMet: true,
    mentions: [],
    isAwaitingSource: false,
  })),
  areConditionsMet: true,
  unclassifiedCash: null,
  canOpenUnclassifiedCash: false,
  expiringReopen: null,
  unsettledAccounts: [],
});
