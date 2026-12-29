import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn, formatVnNumber } from '@mindra-ui';

import {
  isPartnerMergeSuggestionListFiltered,
  toPartnerMergeSuggestionListQuery,
} from '../merge-search-params';
import { usePartnerMergeSuggestionListParams } from '../use-partner-merge-suggestion-list';
import { usePartnerMergeSuggestionsQuery } from '../use-partner-merge-suggestions';
import { PartnerListEmpty } from './partner-list-empty';
import { PartnerMergeSuggestionCardList } from './partner-merge-suggestion-card-list';
import styles from './partner-merge-suggestion-list.module.css';
import { PartnerMergeSuggestionTable } from './partner-merge-suggestion-table';
import { PartnerPager } from './partner-pager';

import type { ReactNode } from 'react';

interface IPartnerMergeSuggestionListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/** A feature may not import the app's common components, so the page hands them in. */
interface IPartnerMergeSuggestionListProps {
  /** Shown while the first page loads. */
  loading: ReactNode;
  /** Shown in place of the card when the list cannot be loaded. */
  renderError: (props: IPartnerMergeSuggestionListErrorProps) => ReactNode;
}

/**
 * Result card of design 4.9, step 1 (Figma 738:10617), and the pages under it. It follows the
 * partner list: a table from a tablet up, one item per suggestion on a phone.
 */
export const PartnerMergeSuggestionList = ({
  loading,
  renderError,
}: IPartnerMergeSuggestionListProps) => {
  const { t } = useTranslation('partner');
  const [params, setParams] = usePartnerMergeSuggestionListParams();
  const query = usePartnerMergeSuggestionsQuery(toPartnerMergeSuggestionListQuery(params));

  const handleRetry = (): void => {
    void query.refetch();
  };
  const handleClearFilters = (): void => {
    void setParams(null);
  };
  const handleChangePage = (page: number): void => {
    void setParams({ page });
  };

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({ onRetry: handleRetry, requestId });
  }

  const { items, meta } = query.data;
  const hasRows = items.length > 0;
  // The last page had none: it says nothing of the status or the page now asked for.
  if (!hasRows && query.isPlaceholderData) return loading;
  // A page past the last one also comes back empty: the way out is the same.
  const isNarrowed = isPartnerMergeSuggestionListFiltered(params) || meta.total > 0;
  const emptyText = isNarrowed ? t('merge.list.noMatch') : t('merge.list.empty');

  return (
    <>
      <Card aria-busy={query.isFetching} className={styles.card}>
        <div className={styles.header}>
          <h2 className={cn(styles.count, 'mindra-text-base-semibold')}>
            {/* The filter keeps the focus: a screen reader hears from here how many suggestions
                it found. Only the count: the hint beside it would be read again at each change. */}
            <span role="status">
              {t('merge.list.count', { count: meta.total, total: formatVnNumber(meta.total, 0) })}
            </span>
          </h2>
          <p className={cn(styles.hint, 'mindra-text-xs-regular')}>{t('merge.list.deciderHint')}</p>
        </div>
        {hasRows ? (
          <>
            <PartnerMergeSuggestionTable className={styles.table} suggestions={items} />
            <PartnerMergeSuggestionCardList className={styles.cards} suggestions={items} />
            <p className={cn(styles.note, 'mindra-text-xs-regular')}>
              {t('merge.list.originNote')}
            </p>
          </>
        ) : (
          <PartnerListEmpty
            message={emptyText}
            onClearFilters={isNarrowed ? handleClearFilters : undefined}
          />
        )}
      </Card>
      {hasRows ? <PartnerPager meta={meta} onPageChange={handleChangePage} /> : null}
    </>
  );
};
