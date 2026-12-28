import { useTranslation } from 'react-i18next';

import { useRereadLostFilters } from '@/features/list-filter';
import { isApiError } from '@/lib';
import { Card, cn, FileCheckIcon } from '@mindra-ui';

import { useAccessReviewParams, useAccessReviewQuery } from '../hooks';
import { accessReviewKeys } from '../queries';
import { toAccessReviewQuery } from '../search-params';
import { AccessReviewCardList } from './access-review-card-list';
import { AccessReviewTable } from './access-review-table';
import styles from './access-review.module.css';
import { ReviewPagination } from './review-pagination';

import type { IReviewListProps } from '../types';

/**
 * The review, a page at a time (UC 4.12, steps 1 to 3). With "Chỉ hiện dòng cần chú ý" on, the
 * card is headed by the number of rows (Figma 736:300616) and an empty result says so (3a,
 * Figma 739:108402).
 */
export const AccessReviewList = ({ loading, renderError }: IReviewListProps) => {
  const { t } = useTranslation('accessReview');
  const [params, setParams] = useAccessReviewParams();
  const query = useAccessReviewQuery(toAccessReviewQuery(params));
  const rereadLostFilters = useRereadLostFilters(accessReviewKeys.filters());

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
        rereadLostFilters();
      },
      requestId,
      error: query.error,
    });
  }

  const { items, meta } = query.data;
  const isAttentionEmpty = params.onlyAttention && items.length === 0;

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
          <AccessReviewTable rows={items} />
          <AccessReviewCardList rows={items} />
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
