import { useTranslation } from 'react-i18next';

import { useRereadLostFilters } from '@/features/list-filter';
import { useKeptRead } from '@/lib';
import { Card, cn, FileCheckIcon } from '@mindra-ui';

import { useAccessReviewParams, useAccessReviewQuery } from '../hooks';
import { accessReviewKeys } from '../queries';
import { getEmptyReviewTextKey, toAccessReviewFilter, toAccessReviewQuery } from '../search-params';
import { AccessReviewCardList } from './access-review-card-list';
import { AccessReviewTable } from './access-review-table';
import styles from './access-review.module.css';
import { ReviewPagination } from './review-pagination';

import type { IReviewListProps } from '../types';

/**
 * The review, a page at a time (UC 4.12, steps 1 to 3). With "Chỉ hiện dòng cần chú ý" on, the
 * card is headed by the number of rows (Figma 736:300616). A review without a row says so (Bảng 3.8;
 * 3a, Figma 739:108402).
 */
export const AccessReviewList = ({ loading, renderError }: IReviewListProps) => {
  const { t } = useTranslation('accessReview');
  const [params, setParams] = useAccessReviewParams();
  const query = useAccessReviewQuery(toAccessReviewQuery(params));
  const { data, failure, isReading } = useKeptRead(query);
  const rereadLostFilters = useRereadLostFilters(accessReviewKeys.filters());

  if (failure) {
    return renderError({
      ...failure,
      onRetry: () => {
        failure.onRetry();
        rereadLostFilters();
      },
    });
  }
  if (!data) return loading;

  const { items, meta } = data;
  // An empty list kept from the filter before would be told with the sentence of the new one.
  if (query.isPlaceholderData && meta.total === 0) return loading;
  const emptyTextKey = getEmptyReviewTextKey(toAccessReviewFilter(params));

  return (
    <Card aria-busy={isReading} className={styles.listCard}>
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
      {meta.total === 0 && emptyTextKey === 'review.attention.empty' ? (
        <div className={styles.emptyState}>
          <FileCheckIcon size={24} />
          <p className="mindra-text-sm-semibold">{t(emptyTextKey)}</p>
          <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
            {t('review.attention.emptyHint')}
          </p>
        </div>
      ) : null}
      {meta.total === 0 && emptyTextKey !== 'review.attention.empty' ? (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t(emptyTextKey)}</p>
      ) : null}
      {meta.total > 0 ? (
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
      ) : null}
    </Card>
  );
};
