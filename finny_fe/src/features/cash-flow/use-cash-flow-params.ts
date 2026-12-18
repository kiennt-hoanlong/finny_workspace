import { useQueryStates } from 'nuqs';

import { cashFlowSearchParams } from './search-params';

/** The period, the filters and the page of "Dòng tiền", kept in the URL. */
export const useCashFlowParams = () => useQueryStates(cashFlowSearchParams);
