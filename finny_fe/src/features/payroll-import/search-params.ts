import { parseAsInteger } from 'nuqs';

/** URL state of "Các lần nhập": the page of the list, 50 imports each. */
export const payrollImportListSearchParams = {
  page: parseAsInteger.withDefault(1),
};

/** URL state of the page of one import: the page of "Bút toán của lần nhập", 50 entries each. */
export const payrollImportEntriesSearchParams = {
  page: parseAsInteger.withDefault(1),
};
