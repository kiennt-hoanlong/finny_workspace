import { useCallback, useEffect } from 'react';

import { useQueryStates } from 'nuqs';

import { usePayrollImportsQuery } from './hooks';
import { payrollImportListSearchParams } from './search-params';

/**
 * "Các lần nhập": the page named by the address, newest import first. A page past the last one,
 * as in a link kept from before an import was deleted, leads to the last page there is: without
 * that the list would show nothing and have no pager to leave by. Only the answer for the page
 * asked for decides, not the page kept on screen while it is read.
 */
export const usePayrollImportList = () => {
  const [params, setParams] = useQueryStates(payrollImportListSearchParams);
  const query = usePayrollImportsQuery({ page: Math.max(1, params.page) });

  const setPage = useCallback(
    (page: number): void => {
      void setParams({ page });
    },
    [setParams],
  );

  const meta = query.isPlaceholderData ? undefined : query.data?.meta;
  const lastPage = meta ? Math.max(1, meta.totalPages) : undefined;
  const isPastLastPage = meta !== undefined && lastPage !== undefined && meta.page > lastPage;
  useEffect(() => {
    if (isPastLastPage) setPage(lastPage);
  }, [isPastLastPage, lastPage, setPage]);

  return { query, setPage };
};
