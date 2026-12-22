import { useAccountingOverviewQuery } from '@/features/journal';
import { getVnTodayIso } from '@/lib';

import type { IAccountingOverviewPeriod } from '@finny/shared';

interface IFiscalYears {
  /** The fiscal years the company has periods in, newest first. Empty until they are read. */
  years: number[];
  /** The fiscal year of the current period; the calendar year until the periods are read. */
  currentYear: number;
  /** The periods of the company, the first one first. */
  periods: IAccountingOverviewPeriod[];
}

/** The fiscal years a book can be filtered by, from the periods of the working company. */
export const useFiscalYears = (): IFiscalYears => {
  const overview = useAccountingOverviewQuery().data;
  const periods = overview?.periods ?? [];
  const current = periods.find(({ id }) => id === overview?.currentPeriodId);

  return {
    years: [...new Set(periods.map(({ fiscalYear }) => fiscalYear))],
    currentYear: current?.fiscalYear ?? Number(getVnTodayIso().slice(0, 4)),
    periods: periods.toSorted((one, other) => one.startDate.localeCompare(other.startDate)),
  };
};
