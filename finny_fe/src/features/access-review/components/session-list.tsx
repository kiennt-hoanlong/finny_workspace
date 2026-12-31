import { ESessionState } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useRereadLostFilters } from '@/features/list-filter';
import { useKeptRead } from '@/lib';
import { Callout, Card, cn } from '@mindra-ui';

import { formatReviewTime, getEndSessionErrorTextKey } from '../format';
import { useReviewSessionsQuery, useSessionsParams, useSessionUserFilter } from '../hooks';
import { accessReviewKeys } from '../queries';
import { toSessionReviewQuery } from '../search-params';
import { useEndReviewSession } from '../use-end-review-session';
import styles from './access-review.module.css';
import { EndReviewSessionDialog } from './end-review-session-dialog';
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
  const { usersQuery, selectedUser, isAwaitingUsers } = useSessionUserFilter();
  const query = useReviewSessionsQuery(toSessionReviewQuery(params, selectedUser?.id), {
    isEnabled: !isAwaitingUsers,
  });
  const rereadLostUsers = useRereadLostFilters(accessReviewKeys.sessionFilters());
  const end = useEndReviewSession();
  const labels = useSessionLabels();

  const users = useKeptRead(usersQuery);
  const sessions = useKeptRead(query);

  // A list waiting for the people fails with them, and tries them again.
  const { failure } = isAwaitingUsers ? users : sessions;
  if (failure) {
    return renderError({
      ...failure,
      onRetry: () => {
        failure.onRetry();
        if (!isAwaitingUsers) rereadLostUsers();
      },
    });
  }
  if (isAwaitingUsers || !sessions.data) return loading;

  const { items, meta } = sessions.data;
  // An empty list kept from the filter before would be told with the sentence of the new one.
  if (query.isPlaceholderData && items.length === 0) return loading;
  const { asked, ended, error } = end;
  const errorText = error ? t(getEndSessionErrorTextKey(error)) : null;
  const isFiltered = selectedUser !== undefined || params.state !== ESessionState.Open;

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
      {errorText && !asked ? <Callout title={errorText} tone="destructive" /> : null}
      <Card aria-busy={sessions.isReading} className={styles.listCard}>
        {items.length > 0 ? (
          <>
            <SessionTable onEnd={end.ask} sessions={items} />
            <SessionCardList onEnd={end.ask} sessions={items} />
          </>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {t(isFiltered ? 'sessions.emptyFiltered' : 'sessions.empty')}
          </p>
        )}
        <ReviewPagination
          meta={meta}
          onPageChange={(page) => {
            void setParams({ page });
          }}
        />
      </Card>
      <EndReviewSessionDialog
        errorText={errorText}
        isPending={end.isPending}
        onCancel={end.cancel}
        onConfirm={end.confirm}
        session={asked}
      />
    </>
  );
};
