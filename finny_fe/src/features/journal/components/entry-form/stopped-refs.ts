import { EJournalEntryInputMode } from '@finny/shared';

import { isBlankEntryLine, isBlankEntryPair, LINE_REFS } from '../../form-schemas';
import { isProjectCost } from './line-usage';

import type { ICodedRef } from '@finny/shared';

import type { TEntryFormValues, TEntrySideFormValues, TLineRef } from '../../form-schemas';
import type { ILineUsage } from './line-usage';

/** A row of "Từng dòng", or a side of a pair. */
type TRefRow = Pick<TEntrySideFormValues, 'stoppedRefs'> &
  Partial<Record<TLineRef, ICodedRef | null>>;

const isShown = (
  ref: TLineRef,
  { expenseItem = null, project = null }: TRefRow,
  usage: ILineUsage,
): boolean => {
  if (ref === 'account') return true;
  if (ref === 'project') return isProjectCost(expenseItem);
  if (ref === 'projectItem') return project !== null;
  return usage[ref];
};

/**
 * The boxes of a copied row to choose again (quy-tac, "Danh mục đã ngừng dùng"): shown empty and
 * red. None the account of the row does not use, which take nothing.
 */
export const getRefsToChoose = (row: TRefRow, usage: ILineUsage): TLineRef[] =>
  row.stoppedRefs.filter((ref) => isShown(ref, row, usage));

/**
 * What choosing in a box settles beside it: either a partner or an employee tells who an amount is
 * of, and a sub-item is of one project.
 */
const SETTLED_BY: Partial<Record<TLineRef, TLineRef>> = {
  partner: 'employee',
  employee: 'partner',
  project: 'projectItem',
};

/** A changed row, without the boxes chosen again since. */
export const settleStoppedRefs = <TRow extends TRefRow>(before: TRefRow, after: TRow): TRow => {
  if (after.stoppedRefs.length === 0) return after;
  const chosen = LINE_REFS.filter((ref) => after[ref] && after[ref].id !== before[ref]?.id);
  const settled = chosen.flatMap((ref) => [ref, SETTLED_BY[ref]]);
  return { ...after, stoppedRefs: after.stoppedRefs.filter((ref) => !settled.includes(ref)) };
};

/** A row of the table with something to choose again. */
export interface IStoppedRow {
  /** From 1, as the table numbers it. */
  lineNo: number;
  refs: TLineRef[];
}

/** The rows with something to choose again, a pair counted once whichever its side. */
export const listStoppedRows = (
  { inputMode, lines, pairs }: Pick<TEntryFormValues, 'inputMode' | 'lines' | 'pairs'>,
  getUsage: (account: ICodedRef | null) => ILineUsage,
): IStoppedRow[] => {
  const rows =
    inputMode === EJournalEntryInputMode.Pair
      ? pairs.map((pair) =>
          isBlankEntryPair(pair)
            ? []
            : [
                ...getRefsToChoose(pair.debit, getUsage(pair.debitAccount)),
                ...getRefsToChoose(pair.credit, getUsage(pair.creditAccount)),
              ],
        )
      : lines.map((line) =>
          isBlankEntryLine(line) ? [] : getRefsToChoose(line, getUsage(line.account)),
        );
  return rows.flatMap((refs, index) => (refs.length > 0 ? [{ lineNo: index + 1, refs }] : []));
};
