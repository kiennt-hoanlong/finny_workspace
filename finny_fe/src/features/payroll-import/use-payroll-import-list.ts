import { useCallback } from 'react';

import { useQueryStates } from 'nuqs';

import { usePayrollImportsQuery } from './hooks';
import { payrollImportListSearchParams } from './search-params';
import { usePageWithinRange } from './use-page-within-range';

/**
 * "Các lần nhập": the page named by the address, newest import first. A page past the last one
 * leads to the last page there is.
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
  usePageWithinRange(query.isPlaceholderData ? undefined : query.data?.meta, setPage);

  return { query, setPage };
};
