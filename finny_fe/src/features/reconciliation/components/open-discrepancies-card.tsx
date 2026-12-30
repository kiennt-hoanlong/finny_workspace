import { EDiscrepancyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { Card, cn } from '@mindra-ui';

import { CardHead } from './card-head';
import { DiscrepancyGrid } from './discrepancy-grid';
import styles from './reconciliation.module.css';
import { LineStatusBadge } from './status-badges';
import { useLineLabels } from './use-line-labels';

import type { IOpenDiscrepancyGroup, IPaginationMeta } from '@finny/shared';

import type { IDiscrepancyColumn } from './discrepancy-rows';

interface IOpenDiscrepanciesCardProps {
  groups: IOpenDiscrepancyGroup[];
  meta: IPaginationMeta;
  /** `discrepancyId` of the row the "Xử lý chênh lệch" card is about. */
  selectedId: string | undefined;
  isBusy: boolean;
  onSelect: (discrepancyId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * The card "Dòng chưa xử lý" (bước 6): every balance that still differs, one line per period,
 * account and party, with the columns of a run and the first and the last run that found it. A line
 * that waits has no note yet: the note is written when it is marked.
 */
export const OpenDiscrepanciesCard = ({
  groups,
  meta,
  selectedId,
  isBusy,
  onSelect,
  onPageChange,
}: IOpenDiscrepanciesCardProps) => {
  const { t } = useTranslation('reconciliation');
  const { getRunName } = useLineLabels();
  const columns: IDiscrepancyColumn<IOpenDiscrepancyGroup>[] = [
    { name: 'firstRun', render: ({ firstRun }) => getRunName(firstRun) },
    { name: 'lastRun', render: ({ lastRun }) => getRunName(lastRun) },
    { name: 'status', render: () => <LineStatusBadge status={EDiscrepancyStatus.Open} /> },
    { name: 'note', render: () => null },
  ];

  return (
    <Card aria-busy={isBusy} className={styles.listCard}>
      <CardHead aside={t('open.order')} title={t('open.title')} />
      {groups.length > 0 ? (
        <DiscrepancyGrid
          marksMismatch
          columns={columns}
          getId={({ discrepancyId }) => discrepancyId}
          label={t('open.title')}
          lines={groups}
          onSelect={onSelect}
          selectedId={selectedId}
        />
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('open.empty')}</p>
      )}
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={onPageChange} /> : null}
    </Card>
  );
};
