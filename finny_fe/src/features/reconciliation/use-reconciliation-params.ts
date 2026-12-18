import { useQueryStates } from 'nuqs';

import { reconciliationSearchParams } from './search-params';

/** The tab, the run and the line on screen, the pages and the filters, kept in the URL. */
export const useReconciliationParams = () => useQueryStates(reconciliationSearchParams);
