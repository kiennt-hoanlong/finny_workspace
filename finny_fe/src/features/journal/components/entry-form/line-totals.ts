import { sumDong } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';

/** "Cộng" and "Chênh lệch Nợ Có" of the rows, to the last dong however large they are. */
export const getLineTotals = (lines: Pick<TEntryLineFormValues, 'debit' | 'credit'>[]) => {
  const debit = sumDong(lines.map((line) => line.debit ?? 0));
  const credit = sumDong(lines.map((line) => line.credit ?? 0));
  return { debit, credit, difference: debit > credit ? debit - credit : credit - debit };
};
