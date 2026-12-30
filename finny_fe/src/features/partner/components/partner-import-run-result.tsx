import { useTranslation } from 'react-i18next';

import { hasPartnerImportErrorFile, hasPartnerImportRowsLeft } from '../import-format';
import { isPartnerImportRunning } from '../queries';
import { usePartnerImportRunRows } from '../use-partner-import-runs';
import { PartnerImportAccountNoteList } from './partner-import-account-note-list';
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
 * the rows it did not write, if any, the codes it gave, and the partners it added without their
 * account.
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
  const hasRowsLeft = hasPartnerImportRowsLeft(run);
  const rows = hasRowsLeft && !view.isPastLast ? view.rows.data : undefined;
  const assigned = view.assigned.data;
  const accountNotes = view.accountNotes.data;
  const handleDownloadErrors = hasPartnerImportErrorFile(run)
    ? () => {
        onDownloadErrors(run);
      }
    : undefined;

  if (isPartnerImportRunning(run)) return <PartnerImportRunSummary run={run} />;

  return (
    <PartnerImportRunSummary run={run}>
      {hasRowsLeft ? (
        <>
          <PartnerImportResultFilter onChange={view.setFilter} value={view.filter} />
          <PartnerImportQueryState
            isPastLast={view.isPastLast}
            loading={loading}
            query={view.rows}
            renderError={renderError}
          />
        </>
      ) : null}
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
        <>
          <PartnerImportAssignedList
            isStale={view.assigned.isPlaceholderData}
            rows={assigned.items}
          />
          <PartnerPager
            label={t('import.assigned.pagination')}
            meta={assigned.meta}
            onPageChange={view.setAssignedPage}
          />
        </>
      ) : null}
      <PartnerImportQueryState loading={null} query={view.accountNotes} renderError={renderError} />
      {accountNotes && accountNotes.items.length > 0 ? (
        <>
          <PartnerImportAccountNoteList
            isStale={view.accountNotes.isPlaceholderData}
            rows={accountNotes.items}
          />
          <PartnerPager
            label={t('import.accountNotes.pagination')}
            meta={accountNotes.meta}
            onPageChange={view.setAccountNotesPage}
          />
        </>
      ) : null}
    </PartnerImportRunSummary>
  );
};
