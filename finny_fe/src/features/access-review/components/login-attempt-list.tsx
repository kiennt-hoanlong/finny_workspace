import { useTranslation } from 'react-i18next';

import { useKeptRead } from '@/lib';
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
  const { data, failure, isReading } = useKeptRead(
    useReviewLoginAttemptsQuery(toLoginAttemptQuery(params)),
  );

  if (failure) return renderError(failure);
  if (!data) return loading;

  const { items, meta } = data;

  return (
    <Card aria-busy={isReading} className={styles.listCard}>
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
