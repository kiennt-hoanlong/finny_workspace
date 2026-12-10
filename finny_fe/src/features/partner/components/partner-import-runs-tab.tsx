import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { CanWrite } from '@/features/access';

import { usePartnerImportRuns } from '../use-partner-import-runs';
import { PartnerImportOutcome } from './partner-import-outcome';
import { PartnerImportQueryState } from './partner-import-query-state';
import { PartnerImportRunList } from './partner-import-run-list';
import { PartnerImportRunResult } from './partner-import-run-result';
import { PartnerImportRunStatus } from './partner-import-run-status';
import styles from './partner-import-tab.module.css';
import { PartnerImportUploadCard } from './partner-import-upload-card';
import { PartnerPager } from './partner-pager';

import type { IPartnerListSlots } from '../types';
import type { IPartnerImportCreation } from '../use-partner-import-creation';

interface IPartnerImportRunsTabProps extends IPartnerListSlots {
  /** "Tải lên", held above the tabs so that a file on its way outlives this tab. */
  creation: IPartnerImportCreation;
}

/**
 * The "Lượt nhập" tab of design 4.6 (UC 4.6 steps 1 to 5): the upload, the imports newest first,
 * and what the import picked found. The upload is left out while the user may not create
 * partners, as while the working company is inactive.
 */
export const PartnerImportRunsTab = ({
  creation,
  loading,
  renderError,
}: IPartnerImportRunsTabProps) => {
  const { t } = useTranslation('partner');
  const view = usePartnerImportRuns();
  const list = view.isPastLast ? undefined : view.runs.data;
  const run = view.shownRun;
  // The first import shown comes with the page, not read out; from then on each one shown is.
  const [isStatusShown, setIsStatusShown] = useState(false);
  if (run && !isStatusShown) setIsStatusShown(true);

  return (
    <div className={styles.tab}>
      <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin03}>
        <PartnerImportUploadCard creation={creation} />
      </CanWrite>
      <PartnerImportQueryState
        isPastLast={view.isPastLast}
        loading={loading}
        query={view.runs}
        renderError={renderError}
      />
      {list ? (
        <>
          <PartnerImportRunList
            isDownloadingErrors={view.isSavingFile}
            isStale={view.runs.isPlaceholderData}
            onDownloadErrors={view.downloadErrors}
            onSelect={view.select}
            runs={list.items}
            selectedId={view.selectedId}
          />
          <PartnerPager
            label={t('import.runs.pagination')}
            meta={list.meta}
            onPageChange={view.changeRunsPage}
          />
        </>
      ) : null}
      {/* Taking the focus brings it into view: the button pressed may be far above or below. */}
      {view.fileErrorText ? (
        <PartnerImportOutcome title={view.fileErrorText} tone="destructive" />
      ) : null}
      {isStatusShown ? <PartnerImportRunStatus run={run} /> : null}
      {run ? (
        <PartnerImportRunResult
          isDownloadingErrors={view.isSavingFile}
          loading={loading}
          onDownloadErrors={view.downloadErrors}
          renderError={renderError}
          run={run}
        />
      ) : (
        <PartnerImportQueryState loading={loading} query={view.run} renderError={renderError} />
      )}
    </div>
  );
};
