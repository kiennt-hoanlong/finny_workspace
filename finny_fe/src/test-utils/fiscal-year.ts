import { ELockStatus } from '@finny/shared';

import type { IAccountingPeriodView, IFiscalYearView } from '@finny/shared';

/** A fiscal year for tests: 2025 of Hoàn Long, the first year, kept on Finny from 07/2025. */
export const makeFiscalYear = (overrides: Partial<IFiscalYearView> = {}): IFiscalYearView => ({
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
  updatedAt: '2026-12-16T00:00:00.000Z',
  ...overrides,
});

const pad = (value: number): string => String(value).padStart(2, '0');

/** The twelve months of a calendar year, the first `preLocked` of them locked from the start. */
export const makeMonthlyPeriods = (year: number, preLocked = 0): IAccountingPeriodView[] =>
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
    };
  });
