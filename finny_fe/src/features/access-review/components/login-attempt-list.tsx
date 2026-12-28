import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Card, cn } from '@mindra-ui';

import { useReviewLoginAttemptsQuery, useSessionsParams } from '../hooks';
import { toLoginAttemptQuery } from '../search-params';
import styles from './access-review.module.css';
import { LoginAttemptCardList } from './login-attempt-card-list';
import { LoginAttemptTable } from './login-attempt-table';
import { ReviewPagination } from './review-pagination';

import type { IReviewListProps } from '../types';

/** The attempts tab (UC 4.12, luồng xem phiên 2), newest first, a page at a time. */
export const LoginAttemptList = ({ loading, renderError }: IReviewListProps) => {
  const { t } = useTranslation('accessReview');
  const [params, setParams] = useSessionsParams();
  const query = useReviewLoginAttemptsQuery(toLoginAttemptQuery(params));

  if (query.isPending) return loading;
  if (query.isError) {
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId,
      error: query.error,
    });
  }

  const { items, meta } = query.data;

  return (
    <Card aria-busy={query.isFetching} className={styles.listCard}>
      {items.length > 0 ? (
        <>
          <LoginAttemptTable attempts={items} />
          <LoginAttemptCardList attempts={items} />
        </>
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('attempts.empty')}</p>
      )}
      <ReviewPagination
        meta={meta}
        onPageChange={(page) => {
          void setParams({ page });
        }}
      />
    </Card>
  );
};
