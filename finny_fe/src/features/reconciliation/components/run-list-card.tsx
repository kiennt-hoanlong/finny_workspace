import { EReconciliationRunStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import {
  Card,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatAmount, formatMoment } from '../format';
import { CardHead } from './card-head';
import styles from './reconciliation.module.css';
import { RunStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

import type { IPaginationMeta, IReconciliationRun } from '@finny/shared';

interface IRunListCardProps {
  runs: IReconciliationRun[];
  meta: IPaginationMeta;
  selectedRunId: string | null;
  /** A filter is set: an empty list says so. */
  isFiltered: boolean;
  isBusy: boolean;
  onSelect: (runId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * The card "Lượt đối soát" (Figma 1665:232935): the runs, newest first; a click opens a run under
 * the card. A failed run is all red and counts no line (ngoại lệ 2a).
 */
export const RunListCard = ({
  runs,
  meta,
  selectedRunId,
  isFiltered,
  isBusy,
  onSelect,
  onPageChange,
}: IRunListCardProps) => {
  const { t } = useTranslation(['reconciliation', 'common']);
  const { getActor } = useLineLabels();

  return (
    <Card aria-busy={isBusy} className={styles.listCard}>
      <CardHead aside={t('runs.order')} title={t('runs.title')} />
      {runs.length > 0 ? (
        <div className={styles.scroll}>
          <DataGrid aria-label={t('runs.title')}>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('runs.column.kind')}</GridHeaderCell>
                <GridHeaderCell>{t('runs.column.startedAt')}</GridHeaderCell>
                <GridHeaderCell>{t('runs.column.finishedAt')}</GridHeaderCell>
                <GridHeaderCell>{t('runs.column.triggeredBy')}</GridHeaderCell>
                <GridHeaderCell>{t('runs.column.status')}</GridHeaderCell>
                <GridHeaderCell type="number">{t('runs.column.discrepancyCount')}</GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>
              {runs.map((run) => (
                <GridRow
                  key={run.id}
                  isSelected={run.id === selectedRunId}
                  onClick={() => onSelect(run.id)}
                  className={cn(
                    styles.clickableRow,
                    run.status === EReconciliationRunStatus.Failed && styles.failedRow,
                  )}
                >
                  <GridCell>
                    {/* The click reaches the row: the button is how a keyboard opens the run. */}
                    <button className={styles.rowButton} type="button">
                      {t(`kind.${run.kind}`)}
                    </button>
                  </GridCell>
                  <GridCell>{formatMoment(run.startedAt)}</GridCell>
                  <GridCell>{formatMoment(run.finishedAt)}</GridCell>
                  <GridCell>{getActor(run.triggeredBy)}</GridCell>
                  <GridCell type="status">
                    <RunStatusBadge status={run.status} />
                  </GridCell>
                  <GridCell type="number">
                    {run.discrepancyCount === null ? '' : formatAmount(run.discrepancyCount)}
                  </GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        </div>
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
          {isFiltered ? t('common:list.noMatch') : t('runs.empty')}
        </p>
      )}
      <BookPager meta={meta} onPageChange={onPageChange} unit="runs" />
    </Card>
  );
};
