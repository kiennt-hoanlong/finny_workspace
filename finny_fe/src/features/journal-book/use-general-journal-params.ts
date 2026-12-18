import { useQueryStates } from 'nuqs';

import { generalJournalSearchParams } from './search-params';

/** Period, search text, "Thiếu tệp" and page of "Sổ Nhật ký chung", kept in the URL. */
export const useGeneralJournalParams = () => useQueryStates(generalJournalSearchParams);
