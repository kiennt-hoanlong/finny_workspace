import { EAuditModule, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';
import { useAccountingOverviewQuery } from '@/features/journal';

import { useGeneralJournalQuery } from './hooks';
import { getJournalDays, toGeneralJournalQuery } from './search-params';
import { useGeneralJournalParams } from './use-general-journal-params';

import type { EBooksVersion, IAccountingOverviewPeriod } from '@finny/shared';

interface IMisaPeriods {
  /**
   * The user may export to MISA, hence close its version too (UC 4.7, 11f; UC 4.19, 1a). Nobody may
   * at a company that has stopped, which is only looked at (FIN-01 QT-16.2 a).
   */
  canExport: boolean;
  /** The user gets the file of an export made before, at a company that has stopped too. */
  canDownload: boolean;
  /** Of the journal on screen. */
  version: EBooksVersion;
  /** The periods of the company, newest first. */
  periods: readonly IAccountingOverviewPeriod[];
  /** The period today falls in, else the newest one; `''` for a company without a period. */
  currentPeriodId: string;
  /** The period the journal shows, or the one its first day falls in. */
  shownPeriodId: string;
}

/**
 * What the head of "Sổ Nhật ký chung" offers about MISA, and the periods its dialogs choose from.
 * `null` until the journal and the periods are read.
 */
export const useMisaPeriods = (): IMisaPeriods | null => {
  const [params] = useGeneralJournalParams();
  const isWritable = useWritePermission(EAuditModule.Fin02, EPermissionAction.Export);
  const journal = useGeneralJournalQuery(toGeneralJournalQuery(params)).data;
  const overview = useAccountingOverviewQuery().data;
  if (!journal || !overview) return null;

  const { periods } = overview;
  const { canExportMisa } = journal.meta;
  const currentPeriodId = overview.currentPeriodId ?? periods[0]?.id ?? '';
  const firstDay = getJournalDays(params)?.from ?? null;
  const ofFirstDay = periods.find(
    ({ startDate, endDate }) => firstDay !== null && startDate <= firstDay && firstDay <= endDate,
  );
  return {
    canExport: canExportMisa && isWritable,
    canDownload: canExportMisa,
    version: params.version,
    periods,
    currentPeriodId,
    shownPeriodId: ofFirstDay?.id ?? params.period ?? currentPeriodId,
  };
};
