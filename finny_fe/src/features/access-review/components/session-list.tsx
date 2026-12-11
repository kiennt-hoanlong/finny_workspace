import { useTranslation } from 'react-i18next';

import { isApiError } from '@/lib';
import { Callout, Card, cn } from '@mindra-ui';

import { formatReviewTime, getEndSessionErrorTextKey } from '../format';
import { useReviewSessionsQuery, useSessionsParams } from '../hooks';
import { toSessionReviewQuery } from '../search-params';
import { useEndReviewSession } from '../use-end-review-session';
import styles from './access-review.module.css';
import { EndOwnSessionDialog } from './end-own-session-dialog';
import { ReviewPagination } from './review-pagination';
import { SessionCardList } from './session-card-list';
import { SessionTable } from './session-table';
import { useSessionLabels } from './use-session-labels';

import type { IReviewListProps } from '../types';

/**
 * The sessions tab (UC 4.12, luồng xem phiên 1 and luồng kết thúc phiên). An ended session is
 * told with the sentence of Bảng 3.6 (Figma 739:105164).
 */
export const SessionList = ({ loading, renderError }: IReviewListProps) => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [params, setParams] = useSessionsParams();
  const query = useReviewSessionsQuery(toSessionReviewQuery(params));
  const end = useEndReviewSession();
  const labels = useSessionLabels();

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
  const { ended, error } = end;

  return (
    <>
      {ended ? (
        <Callout title={t('sessions.ended', { count: 1 })} tone="success">
          {t('sessions.endedDetail', {
            name: ended.session.userName,
            device: labels.getDevice(ended.session),
            time: formatReviewTime(ended.endedAt),
          })}
        </Callout>
      ) : null}
      {error ? <Callout title={t(getEndSessionErrorTextKey(error))} tone="destructive" /> : null}
      <Card aria-busy={query.isFetching} className={styles.listCard}>
        {items.length > 0 ? (
          <>
            <SessionTable onEnd={end.requestEnd} sessions={items} />
            <SessionCardList onEnd={end.requestEnd} sessions={items} />
          </>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('sessions.empty')}</p>
        )}
        <ReviewPagination
          meta={meta}
          onPageChange={(page) => {
            void setParams({ page });
          }}
        />
      </Card>
      <EndOwnSessionDialog
        isOpen={end.ownSession !== null}
        isPending={end.isPending}
        onCancel={end.cancelOwn}
        onConfirm={end.confirmOwn}
      />
    </>
  );
};
