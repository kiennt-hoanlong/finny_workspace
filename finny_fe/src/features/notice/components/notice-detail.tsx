import { isApiError } from '@/lib';

import { useNoticeListParams, useNoticeQuery } from '../hooks';
import { NoticeDetailCard } from './notice-detail-card';

import type { INoticeListItem } from '@finny/shared';

import type { INoticeReadProps } from '../types';

interface INoticeDetailProps extends INoticeReadProps {
  onResend: (notice: INoticeListItem) => void;
}

/** The details of the row the address names, under the list (FIN-04 UC-02, step 3). */
export const NoticeDetail = ({ loading, renderError, onResend }: INoticeDetailProps) => {
  const [{ notice: id }] = useNoticeListParams();
  const query = useNoticeQuery(id);

  if (id === null) return null;
  if (query.isPending) return loading;
  if (query.isError) {
    return renderError({
      onRetry: () => {
        void query.refetch();
      },
      requestId: isApiError(query.error) ? query.error.requestId : undefined,
      error: query.error,
    });
  }
  return <NoticeDetailCard notice={query.data} onResend={onResend} />;
};
