import { useRereadLostFilters } from '@/features/list-filter';
import { isApiError } from '@/lib';

import { useNoticeListParams, useNoticesQuery } from '../hooks';
import { noticeKeys } from '../queries';
import { toNoticeListQuery } from '../search-params';
import { NoticeListCard } from './notice-list-card';

import type { INoticeListItem } from '@finny/shared';

import type { INoticeReadProps } from '../types';

interface INoticeListProps extends INoticeReadProps {
  onResend: (notice: INoticeListItem) => void;
}

/**
 * The notices the viewer may see (FIN-04 UC-02, step 1), a page at a time: those of every company
 * where they hold View of FIN-04, and those of no company. The server decides which.
 */
export const NoticeList = ({ loading, renderError, onResend }: INoticeListProps) => {
  const [params] = useNoticeListParams();
  const query = useNoticesQuery(toNoticeListQuery(params));
  const rereadLostFilters = useRereadLostFilters(noticeKeys.filters());

  if (query.isPending) return loading;
  if (query.isError) {
    return renderError({
      onRetry: () => {
        void query.refetch();
        rereadLostFilters();
      },
      requestId: isApiError(query.error) ? query.error.requestId : undefined,
      error: query.error,
    });
  }
  return <NoticeListCard isFetching={query.isFetching} onResend={onResend} page={query.data} />;
};
