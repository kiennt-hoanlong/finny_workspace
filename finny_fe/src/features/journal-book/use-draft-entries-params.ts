import { useQueryStates } from 'nuqs';

import { draftEntriesSearchParams } from './search-params';

/** Fiscal year, search text and page of the tab "Bút toán nháp và đã hủy", kept in the URL. */
export const useDraftEntriesParams = () => useQueryStates(draftEntriesSearchParams);
