import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { Card } from '@mindra-ui';

import { formatRunDay } from '../format';
import { CardHead } from './card-head';
import { DiscrepancyGrid } from './discrepancy-grid';
import { LineNote } from './line-note';
import styles from './reconciliation.module.css';
import { LineStatusBadge } from './status-badges';

import type {
  IBalanceDiscrepancy,
  IBalanceDiscrepancyPage,
  IReconciliationRunRef,
} from '@finny/shared';

import type { IDiscrepancyColumn } from './discrepancy-rows';

const COLUMNS: IDiscrepancyColumn<IBalanceDiscrepancy>[] = [
  { name: 'status', render: ({ status }) => <LineStatusBadge status={status} /> },
  { name: 'note', render: ({ note }) => <LineNote note={note} /> },
];

interface IRunDiscrepanciesCardProps {
  run: IReconciliationRunRef;
  lines: IBalanceDiscrepancyPage;
  /** The line the "Xử lý chênh lệch" card is about. */
  selectedLineId: string | undefined;
  onSelect: (lineId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * "Dòng chênh lệch của lượt …" (Figma 3424:639299): the lines a nightly or a period-lock run found,
 * with how each was closed. The pairs that differ stay red once the line is closed (3424:639317).
 */
export const RunDiscrepanciesCard = ({
  run,
  lines,
  selectedLineId,
  onSelect,
  onPageChange,
}: IRunDiscrepanciesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const title = t('lines.title', { day: formatRunDay(run) });

  return (
    <Card className={styles.listCard}>
      <CardHead aside={t('lines.pairs')} title={title} />
      <DiscrepancyGrid
        marksMismatch
        columns={COLUMNS}
        getId={({ id }) => id}
        label={title}
        lines={lines.items}
        onSelect={onSelect}
        selectedId={selectedLineId}
      />
      {lines.meta.totalPages > 1 ? (
        <BookPager meta={lines.meta} onPageChange={onPageChange} />
      ) : null}
    </Card>
  );
};
