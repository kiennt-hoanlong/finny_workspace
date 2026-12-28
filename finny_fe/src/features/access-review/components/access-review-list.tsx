import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn, FileCheckIcon } from '@mindra-ui';

import { useAccessReviewParams, useAccessReviewQuery } from '../hooks';
import { toAccessReviewQuery } from '../search-params';
import { AccessReviewCardList } from './access-review-card-list';
import { AccessReviewTable } from './access-review-table';
import styles from './access-review.module.css';
import { ReviewPagination } from './review-pagination';

import type { IReviewListProps } from '../types';

/**
 * The review, a page at a time (UC 4.12, steps 1 to 3). With "Chỉ hiện dòng cần chú ý" on, the
 * card is headed by the number of rows (Figma 736:300616) and an empty result says so (3a,
 * Figma 739:108402). Without it, a filter that leaves no row says that nothing matches.
 */
export const AccessReviewList = ({ loading, renderError }: IReviewListProps) => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [params, setParams] = useAccessReviewParams();
  const query = useAccessReviewQuery(toAccessReviewQuery(params));

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
    });
  }

  const { items, meta } = query.data;
  // An empty list kept from the filter before would be told with the sentence of the new one.
  if (query.isPlaceholderData && items.length === 0) return loading;
  const isAttentionEmpty = params.onlyAttention && items.length === 0;
  const isFiltered =
    params.companyId !== null || params.role !== null || params.accountStatus !== null;

  return (
    <Card aria-busy={query.isFetching} className={styles.listCard}>
      {params.onlyAttention ? (
        <header className={styles.cardHeader}>
          <h2 className={cn(styles.cardHeading, 'mindra-text-base-semibold')}>
            {t('review.attention.title')}
          </h2>
          <span className={cn(styles.count, 'mindra-text-xs-regular')}>
            {t('review.attention.count', { count: meta.total })}
          </span>
        </header>
      ) : null}
      {isAttentionEmpty ? (
        <div className={styles.emptyState}>
          <FileCheckIcon size={24} />
          <p className="mindra-text-sm-semibold">{t('review.attention.empty')}</p>
          <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
            {t('review.attention.emptyHint')}
          </p>
        </div>
      ) : (
        <>
          {isFiltered && items.length === 0 ? (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('common:list.noMatch')}</p>
          ) : (
            <>
              <AccessReviewTable rows={items} />
              <AccessReviewCardList rows={items} />
            </>
          )}
          <ReviewPagination
            meta={meta}
            onPageChange={(page) => {
              void setParams({ page });
            }}
          />
        </>
      )}
    </Card>
  );
};
