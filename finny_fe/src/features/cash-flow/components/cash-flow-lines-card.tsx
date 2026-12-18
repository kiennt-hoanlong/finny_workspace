import { useTranslation } from 'react-i18next';

import { BookPager, formatMonth } from '@/features/journal';
import { BookEmptyState } from '@/features/journal-book';
import { Card, cn } from '@mindra-ui';

import { CashFlowTable } from './cash-flow-table';
import styles from './cash-flow.module.css';

import type { TCashFlowPeriod } from '@finny/shared';

import type { ICashFlowLinePage } from '../types';
import type { TCashFlowSelection } from './cash-flow-table';

interface ICashFlowLinesCardProps {
  page: ICashFlowLinePage;
  period: TCashFlowPeriod;
  /** A filter other than the period is set: an empty list says nothing matches. */
  isFiltered: boolean;
  /** The rows shown are of the filters before: the next ones are on their way. */
  isBusy: boolean;
  selection?: TCashFlowSelection;
  onEdit: (lineId: string) => void;
  onPageChange: (page: number) => void;
}

/** The card "Dòng tiền kỳ 01/2027" (Figma 743:75624): the count or the ticks, the rows, the pages. */
export const CashFlowLinesCard = ({
  page,
  period,
  isFiltered,
  isBusy,
  selection,
  onEdit,
  onPageChange,
}: ICashFlowLinesCardProps) => {
  const { t } = useTranslation('cashFlow');
  const month = formatMonth(period.startDate);
  const selectedCount = selection?.selectedIds.length ?? 0;
  const selectedKey = period.isLocked ? 'card.selectedLocked' : 'card.selected';
  const aside =
    selectedCount > 0
      ? t(selectedKey, { count: selectedCount, period: month })
      : t('card.count', { count: page.meta.total });

  return (
    <Card aria-busy={isBusy} className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
          {t('card.title', { period: month })}
        </h2>
        <span className={cn(styles.cardAside, 'mindra-text-xs-regular')}>{aside}</span>
      </div>
      {page.items.length > 0 ? (
        <div className={cn(styles.scroll, isBusy && styles.stale)}>
          <CashFlowTable lines={page.items} onEdit={onEdit} selection={selection} />
        </div>
      ) : (
        <BookEmptyState
          description={isFiltered ? t('card.emptyFilteredHint') : t('card.emptyHint')}
          icon={isFiltered ? 'search' : 'document'}
          title={isFiltered ? t('card.emptyFiltered') : t('card.empty', { period: month })}
        />
      )}
      <BookPager meta={page.meta} onPageChange={onPageChange} />
      <p className={cn(styles.footnote, 'mindra-text-xs-regular')}>{t('card.footnote')}</p>
    </Card>
  );
};
