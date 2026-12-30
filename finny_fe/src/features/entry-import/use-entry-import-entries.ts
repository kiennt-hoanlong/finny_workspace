import { useCallback } from 'react';

import { useQueryStates } from 'nuqs';

import { useEntryImportEntriesQuery } from './hooks';
import { entryImportEntriesSearchParams } from './search-params';
import { usePageWithinRange } from './use-page-within-range';

/**
 * "Bút toán của lần nhập": the page named by the address, in the order of the file. A page past the
 * last one leads to the last page there is.
 */
export const useEntryImportEntries = (importId: string) => {
  const [params, setParams] = useQueryStates(entryImportEntriesSearchParams);
  const query = useEntryImportEntriesQuery(importId, { page: Math.max(1, params.page) });

  const setPage = useCallback(
    (page: number): void => {
      void setParams({ page });
    },
    [setParams],
  );
  usePageWithinRange(query.isPlaceholderData ? undefined : query.data?.meta, setPage);

  return { query, setPage };
};
