import { EDiscrepancyResolution } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { Card } from '@mindra-ui';

import { CardHead } from './card-head';
import { DiscrepancyGrid } from './discrepancy-grid';
import styles from './reconciliation.module.css';
import { ResolutionResult } from './resolution-result';
import { LineStatusBadge } from './status-badges';

import type {
  IBalanceDiscrepancy,
  IBalanceDiscrepancyPage,
  IReconciliationRun,
} from '@finny/shared';

import type { IDiscrepancyColumn } from './discrepancy-rows';

const COLUMNS: IDiscrepancyColumn<IBalanceDiscrepancy>[] = [
  { name: 'resolutionStatus', render: ({ status }) => <LineStatusBadge status={status} /> },
];

interface IRecalculationLinesCardProps {
  run: IReconciliationRun;
  lines: IBalanceDiscrepancyPage;
  /** The lines are those the run closed; otherwise those it still finds (12a). */
  isClosedList: boolean;
  onPageChange: (page: number) => void;
}

/**
 * The lines of a recalculation: "Dòng chênh lệch đã đóng" (Figma 3424:639303) with how they were
 * closed, or "Dòng chênh lệch còn lại" (Figma 3424:639315), which nothing closed.
 */
export const RecalculationLinesCard = ({
  run,
  lines,
  isClosedList,
  onPageChange,
}: IRecalculationLinesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const title = isClosedList ? t('lines.closedTitle') : t('lines.remainingTitle');

  return (
    <Card className={styles.listCard}>
      <CardHead aside={t('lines.count', { count: lines.meta.total })} title={title} />
      <DiscrepancyGrid columns={COLUMNS} getId={({ id }) => id} label={title} lines={lines.items} />
      {lines.meta.totalPages > 1 ? (
        <BookPager meta={lines.meta} onPageChange={onPageChange} />
      ) : null}
      {isClosedList ? (
        <ResolutionResult
          resolution={EDiscrepancyResolution.Recalculation}
          resolvedAt={run.finishedAt}
          resolver={run.triggeredBy}
        />
      ) : null}
    </Card>
  );
};
