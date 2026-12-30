import { formatMonthRange } from '@/features/journal';
import { formatVnNumber } from '@mindra-ui';

import type { IEntryImport } from '@finny/shared';

/** "Tải mẫu tệp": the browser saves it under this name. */
export const ENTRY_IMPORT_TEMPLATE_FILE_NAME = 'mau-but-toan-nhap-bu.xlsx';

/** What the sentences that count something take: `count` picks the form, `total` is shown. */
export const countOf = (count: number): { count: number; total: string } => ({
  count,
  total: formatVnNumber(count, 0),
});

/**
 * "Kỳ trong tệp": "07/2025", or "07/2025 – 09/2025". Empty for a file no row of which is in a month
 * to catch up on.
 */
export const formatImportMonths = ({
  fromMonth,
  toMonth,
}: Pick<IEntryImport, 'fromMonth' | 'toMonth'>): string =>
  fromMonth && toMonth ? formatMonthRange(`${fromMonth}-01`, `${toMonth}-01`) : '';

/** The rows of a document, as Excel numbers them, those that follow one another as one: "2–4, 7". */
export const formatRowNos = (rowNos: readonly number[]): string => {
  const runs = rowNos.reduce<{ first: number; last: number }[]>((found, rowNo) => {
    const run = found.at(-1);
    return run?.last === rowNo - 1
      ? [...found.slice(0, -1), { first: run.first, last: rowNo }]
      : [...found, { first: rowNo, last: rowNo }];
  }, []);
  return runs
    .map(({ first, last }) => (first === last ? String(first) : `${first}–${last}`))
    .join(', ');
};
