import { EReconciliationRunStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { useReconciliationRunsQuery } from '../hooks';
import { toRunListQuery } from '../search-params';
import { useReconciliationParams } from '../use-reconciliation-params';
import { useRunDetail } from '../use-run-detail';
import { OpenRunNotice } from './open-run-notice';
import styles from './reconciliation.module.css';
import { RunDetail } from './run-detail';
import { RunFilters } from './run-filters';
import { RunListCard } from './run-list-card';
import { ScreenCallout } from './screen-callout';
import { toErrorStateProps } from './screen-states';

import type { TRecalculation } from '../use-recalculation';
import type { IScreenStates } from './screen-states';

interface IRunsTabProps extends IScreenStates {
  recalculation: TRecalculation;
}

/**
 * The tab "Lượt đối soát" (Figma 1665:232935, 1665:233177): what a recalculation says, the filters,
 * the yellow line of a run with open lines, the runs, then the run chosen. Without `run` in the URL
 * the newest run of the list is the one chosen.
 */
export const RunsTab = ({ loading, renderError, recalculation }: IRunsTabProps) => {
  const { t } = useTranslation('reconciliation');
  const [params, setParams] = useReconciliationParams();
  const runsQuery = useReconciliationRunsQuery(toRunListQuery(params));
  const runs = runsQuery.data?.items ?? [];
  const selectedRunId = params.run ?? runs[0]?.id ?? null;
  const detail = useRunDetail(selectedRunId, params.linePage);
  const isFiltered = [params.from, params.to, params.kind, params.status].some(Boolean);

  const selectRun = (runId: string): void => {
    recalculation.dismiss();
    void setParams({ run: runId, line: null, linePage: null });
  };
  const askRecalculation = (note: string): void => {
    // The run chosen stays on screen while the run that starts joins the list above it.
    void setParams({ run: selectedRunId });
    recalculation.ask(note);
  };
  const retryRuns = (): void => {
    void runsQuery.refetch();
  };

  return (
    <>
      <ScreenCallout recalculation={recalculation} run={detail.run} />
      <RunFilters />
      <OpenRunNotice shownRun={detail.run} />
      {runsQuery.isPending ? loading : null}
      {runsQuery.isError ? renderError(toErrorStateProps(runsQuery.error, retryRuns)) : null}
      {runsQuery.data ? (
        <RunListCard
          isBusy={runsQuery.isFetching}
          isFiltered={isFiltered || params.openOnly}
          meta={runsQuery.data.meta}
          onSelect={selectRun}
          runs={runs}
          selectedRunId={selectedRunId}
          onPageChange={(page) => {
            void setParams({ page, run: null, line: null, linePage: null });
          }}
        />
      ) : null}
      {runs.some(({ status }) => status === EReconciliationRunStatus.Failed) ? (
        <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('runs.failedNote')}</p>
      ) : null}
      <RunDetail
        detail={detail}
        isStarting={recalculation.isStarting}
        lineId={params.line}
        loading={loading}
        onRecalculate={askRecalculation}
        renderError={renderError}
        onLinePageChange={(linePage) => {
          void setParams({ linePage, line: null });
        }}
        onSelectLine={(line) => {
          void setParams({ line });
        }}
      />
    </>
  );
};
