import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { BookEmptyState } from '@/features/journal-book';
import { Card, cn } from '@mindra-ui';

import { formatPeriods } from '../format';
import { CashFlowTable } from './cash-flow-table';
import styles from './cash-flow.module.css';

import type { TCashFlowPeriod } from '@finny/shared';

import type { ICashFlowLinePage } from '../types';
import type { TCashFlowSelection } from './cash-flow-table';

interface ICardAsideProps {
  page: ICashFlowLinePage;
  /** The periods of the company, newest first. */
  periods: readonly TCashFlowPeriod[];
  /** Those on screen. */
  chosen: readonly TCashFlowPeriod[];
  selection?: TCashFlowSelection;
}

interface ICashFlowLinesCardProps extends ICardAsideProps {
  /** A filter other than the periods is set: an empty list says nothing matches. */
  isFiltered: boolean;
  /** The rows shown are of the filters before: the next ones are on their way. */
  isBusy: boolean;
  onEdit: (lineId: string) => void;
  onPageChange: (page: number) => void;
}

/**
 * How many lines there are (Figma 1709:199488), or how many are ticked, and the locked periods some
 * of these are in, which the assignment leaves out (1665:234517).
 */
const CardAside = ({ page, periods, chosen, selection }: ICardAsideProps) => {
  const { t } = useTranslation('cashFlow');
  const ticked = page.items.filter(({ id }) => selection?.isSelected(id));
  const locked = ticked.map(({ period }) => period).filter(({ isLocked }) => isLocked);

  if (ticked.length === 0) {
    return t('card.count', { count: page.meta.total, period: formatPeriods(chosen, periods) });
  }
  if (locked.length === 0) return t('card.selected', { count: ticked.length });
  return t('card.selectedLocked', {
    count: ticked.length,
    period: formatPeriods(locked, periods),
  });
};

/** The card "Dòng tiền kỳ 01/2027": the count or the ticks, the rows, the pages. */
export const CashFlowLinesCard = ({
  page,
  periods,
  chosen,
  isFiltered,
  isBusy,
  selection,
  onEdit,
  onPageChange,
}: ICashFlowLinesCardProps) => {
  const { t } = useTranslation(['cashFlow', 'common']);

  return (
    <Card aria-busy={isBusy} className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
          {t('card.title', { period: formatPeriods(chosen, periods) })}
        </h2>
        <span className={cn(styles.cardAside, 'mindra-text-xs-regular')}>
          <CardAside chosen={chosen} page={page} periods={periods} selection={selection} />
        </span>
      </div>
      {page.items.length > 0 ? (
        <div className={cn(styles.scroll, isBusy && styles.stale)}>
          <CashFlowTable lines={page.items} onEdit={onEdit} selection={selection} />
        </div>
      ) : (
        <BookEmptyState
          description={isFiltered ? undefined : t('card.emptyHint')}
          icon={isFiltered ? 'search' : 'document'}
          title={isFiltered ? t('common:list.noMatch') : t('card.empty')}
        />
      )}
      <BookPager meta={page.meta} onPageChange={onPageChange} />
      <p className={cn(styles.footnote, 'mindra-text-xs-regular')}>{t('card.footnote')}</p>
    </Card>
  );
};
