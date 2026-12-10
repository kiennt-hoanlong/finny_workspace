import { useTranslation } from 'react-i18next';

import { hasPartnerImportErrorFile } from '../import-format';
import { isPartnerImportRunning } from '../queries';
import { usePartnerImportRunRows } from '../use-partner-import-runs';
import { PartnerImportAssignedList } from './partner-import-assigned-list';
import { PartnerImportQueryState } from './partner-import-query-state';
import { PartnerImportResultFilter } from './partner-import-result-filter';
import { PartnerImportRowList } from './partner-import-row-list';
import { PartnerImportRunSummary } from './partner-import-run-summary';
import { PartnerPager } from './partner-pager';

import type { IPartnerImport } from '@finny/shared';

import type { IPartnerListSlots } from '../types';

interface IPartnerImportRunResultProps extends IPartnerListSlots {
  run: IPartnerImport;
  onDownloadErrors: (run: IPartnerImport) => void;
  isDownloadingErrors: boolean;
}

/**
 * The import picked in the list (design 4.6, step 1): its counts, then, once it has finished,
 * the rows it did not write and the codes it gave.
 */
export const PartnerImportRunResult = ({
  run,
  onDownloadErrors,
  isDownloadingErrors,
  loading,
  renderError,
}: IPartnerImportRunResultProps) => {
  const { t } = useTranslation('partner');
  const view = usePartnerImportRunRows(run);
  const rows = view.isPastLast ? undefined : view.rows.data;
  const assigned = view.assigned.data;
  const handleDownloadErrors = hasPartnerImportErrorFile(run)
    ? () => {
        onDownloadErrors(run);
      }
    : undefined;

  if (isPartnerImportRunning(run)) return <PartnerImportRunSummary run={run} />;

  return (
    <PartnerImportRunSummary run={run}>
      <PartnerImportResultFilter onChange={view.setFilter} value={view.filter} />
      <PartnerImportQueryState
        isPastLast={view.isPastLast}
        loading={loading}
        query={view.rows}
        renderError={renderError}
      />
      {rows ? (
        <>
          <PartnerImportRowList
            isDownloadingErrors={isDownloadingErrors}
            isStale={view.rows.isPlaceholderData}
            onDownloadErrors={handleDownloadErrors}
            rows={rows.items}
          />
          <PartnerPager
            label={t('import.rows.pagination')}
            meta={rows.meta}
            onPageChange={view.setRowsPage}
          />
        </>
      ) : null}
      <PartnerImportQueryState loading={null} query={view.assigned} renderError={renderError} />
      {assigned && assigned.items.length > 0 ? (
        <PartnerImportAssignedList
          more={assigned.meta.total - assigned.items.length}
          rows={assigned.items}
        />
      ) : null}
    </PartnerImportRunSummary>
  );
};
