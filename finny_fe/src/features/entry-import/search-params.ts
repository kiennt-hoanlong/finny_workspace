import { parseAsInteger } from 'nuqs';

/** URL state of "Các lần nhập": the page of the list, 50 imports each. */
export const entryImportListSearchParams = {
  page: parseAsInteger.withDefault(1),
};

/** URL state of the page of one import: the page of its entries, 50 each. */
export const entryImportEntriesSearchParams = {
  page: parseAsInteger.withDefault(1),
};
