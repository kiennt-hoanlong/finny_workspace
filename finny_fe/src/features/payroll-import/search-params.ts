import { parseAsInteger } from 'nuqs';

/** URL state of "Các lần nhập": the page of the list, 50 imports each. */
export const payrollImportListSearchParams = {
  page: parseAsInteger.withDefault(1),
};
