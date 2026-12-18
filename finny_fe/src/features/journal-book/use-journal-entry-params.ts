import { useQueryStates } from 'nuqs';

import { journalEntrySearchParams } from './search-params';

/** What the address of an entry's page says: the line to mark, if a trace led there. */
export const useJournalEntryParams = () => useQueryStates(journalEntrySearchParams);
