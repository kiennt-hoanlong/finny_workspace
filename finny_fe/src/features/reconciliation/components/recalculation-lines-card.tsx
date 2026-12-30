import { EDiscrepancyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { Card } from '@mindra-ui';

import { CardHead } from './card-head';
import { DiscrepancyGrid } from './discrepancy-grid';
import styles from './reconciliation.module.css';
import { ResolutionResult } from './resolution-result';
import { LineStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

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
 * The lines of a recalculation: "Dòng chênh lệch đã đóng" (Figma 3424:639303), closed with its
 * cause as their note (bước 11), or "Dòng chênh lệch còn lại" (Figma 3424:639315), which wait.
 */
export const RecalculationLinesCard = ({
  run,
  lines,
  isClosedList,
  onPageChange,
}: IRecalculationLinesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const { getClosingNote } = useLineLabels();
  const title = isClosedList ? t('lines.closedTitle') : t('lines.remainingTitle');

  return (
    <Card className={styles.listCard}>
      <CardHead aside={t('lines.count', { count: lines.meta.total })} title={title} />
      <DiscrepancyGrid columns={COLUMNS} getId={({ id }) => id} label={title} lines={lines.items} />
      {lines.meta.totalPages > 1 ? (
        <BookPager meta={lines.meta} onPageChange={onPageChange} />
      ) : null}
      <ResolutionResult
        outcome={isClosedList ? getClosingNote(run) : t(`lineStatus.${EDiscrepancyStatus.Open}`)}
      />
    </Card>
  );
};
