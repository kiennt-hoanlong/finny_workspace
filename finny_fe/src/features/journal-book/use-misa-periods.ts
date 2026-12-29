import { useAccountingOverviewQuery } from '@/features/journal';

import { useGeneralJournalQuery } from './hooks';
import { toGeneralJournalQuery } from './search-params';
import { useGeneralJournalParams } from './use-general-journal-params';

import type { EBooksVersion, IAccountingOverviewPeriod } from '@finny/shared';

interface IMisaPeriods {
  /** The user may export to MISA, hence close its version too (UC 4.7, 11f; UC 4.19, 1a). */
  canExport: boolean;
  /** Of the journal on screen. */
  version: EBooksVersion;
  /** The periods of the company, newest first. */
  periods: readonly IAccountingOverviewPeriod[];
  /** The period today falls in, else the newest one; `''` for a company without a period. */
  currentPeriodId: string;
  /** The period the journal shows. */
  shownPeriodId: string;
}

/**
 * What the head of "Sổ Nhật ký chung" offers about MISA, and the periods its dialogs choose from.
 * `null` until the journal and the periods are read.
 */
export const useMisaPeriods = (): IMisaPeriods | null => {
  const [params] = useGeneralJournalParams();
  const journal = useGeneralJournalQuery(toGeneralJournalQuery(params)).data;
  const overview = useAccountingOverviewQuery().data;
  if (!journal || !overview) return null;

  const { periods } = overview;
  const currentPeriodId = overview.currentPeriodId ?? periods[0]?.id ?? '';
  return {
    canExport: journal.meta.canExportMisa,
    version: params.version,
    periods,
    currentPeriodId,
    shownPeriodId: params.period ?? currentPeriodId,
  };
};
