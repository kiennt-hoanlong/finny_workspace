import { isApiError } from '@/lib';

import type { UseQueryResult } from '@tanstack/react-query';

import type { IPartnerListSlots } from '../types';

interface IPartnerImportQueryStateProps extends IPartnerListSlots {
  query: Pick<UseQueryResult, 'isLoading' | 'isLoadingError' | 'error' | 'refetch'>;
  /**
   * The page the query holds is past the last one: the last page, asked for in its place, is on
   * its way, though the query, holding an answer, no longer counts as loading.
   */
  isPastLast?: boolean;
}

/**
 * What stands in for a list of the import page until its data comes: `loading` while it is read
 * for the first time or under another filter, or while its last page replaces one past it; else
 * the error. A later read that fails, such as a poll of an import still running, keeps the list
 * it had.
 */
export const PartnerImportQueryState = ({
  query,
  isPastLast = false,
  loading,
  renderError,
}: IPartnerImportQueryStateProps) => {
  if (query.isLoading || isPastLast) return loading;
  if (!query.isLoadingError) return null;
  return renderError({
    onRetry: () => {
      void query.refetch();
    },
    requestId: isApiError(query.error) ? query.error.requestId : undefined,
  });
};
