import { useEffect } from 'react';

import { ECashSourceStatus } from '@finny/shared';
import { useQuery } from '@tanstack/react-query';

import { CASH_SOURCE_LINKED_PARAM } from '@/constants';
import { isApiError } from '@/lib';

import { useCashSourcePageParams, useSelectedCashSource } from './hooks';
import { cashSourceDetailOptions } from './queries';
import { toCashSourceQuery } from './search-params';

import type { ICashSource } from '@finny/shared';
import type { UseQueryResult } from '@tanstack/react-query';

/**
 * "Mở bản ghi đích" of a request (FIN-21 4.9 bước 5): when the list leaves the source out because
 * it is no longer in use, the filter turns to "Ngừng dùng" so its row shows (UC 4.16 bước 1). The
 * link is followed once: its mark then leaves the address, so "Back", a reload, a filter the user
 * turns or a source selected by a write turn nothing. A source that is gone, or an id that is none,
 * leaves the list as it is.
 */
export const useLinkedCashSource = (list: UseQueryResult<ICashSource[]>) => {
  const [params, setParams] = useCashSourcePageParams();
  const { selectedId } = useSelectedCashSource();
  const isLinked = params[CASH_SOURCE_LINKED_PARAM];
  const isFiltered = Object.keys(toCashSourceQuery(params)).length > 0;
  // Rows kept from an earlier visit do not tell: the source may have been stopped since.
  const isListRead = list.isSuccess && list.isFetchedAfterMount && !list.isPlaceholderData;
  const isListed = isListRead && list.data.some(({ id }) => id === selectedId);
  const isAsked = isLinked && selectedId !== null && !isFiltered && isListRead && !isListed;
  const linked = useQuery({ ...cashSourceDetailOptions(selectedId ?? ''), enabled: isAsked });
  const isGone = isApiError(linked.error, 404) || isApiError(linked.error, 400);
  const isInactive = isAsked && linked.data?.status === ECashSourceStatus.Inactive;
  const isFollowed =
    isLinked &&
    (selectedId === null || isFiltered || isListed || isGone || linked.data !== undefined);

  useEffect(() => {
    if (!isFollowed) return;
    void setParams(
      {
        [CASH_SOURCE_LINKED_PARAM]: null,
        ...(isInactive && { status: ECashSourceStatus.Inactive, page: null }),
      },
      { history: 'replace' },
    );
  }, [isFollowed, isInactive, setParams]);

  return {
    isPending: isAsked && (linked.isLoading || isInactive),
    error: isAsked && !isGone ? linked.error : null,
    refetch: linked.refetch,
  };
};
