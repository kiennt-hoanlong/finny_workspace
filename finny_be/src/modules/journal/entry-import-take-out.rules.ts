import { EJournalEntryStatus, EMergedRowsState, JOURNAL_LINES_MIN, sumDong } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeContraTexts, totalOf } from './journal-entry-draft.rules';
import { IFileRow, withFilePairs } from './journal-file-pairs.rules';
import type { IContraLine } from './journal-pairs.rules';

/** What says whether an entry can do without the rows a file added to it. */
export interface ISharedLine {
  debit: number;
  credit: number;
  /** The import whose file it came from; `null` for a line typed in Finny. */
  entryImportId: string | null;
}

/** The lines an entry keeps without the rows of an import; `null` when they are no entry. */
const findLinesLeft = <TLine extends ISharedLine>(
  lines: readonly TLine[],
  entryImportId: string,
): TLine[] | null => {
  const left = lines.filter((line) => line.entryImportId !== entryImportId);
  const isBalanced =
    sumDong(left.map(({ debit }) => debit)) === sumDong(left.map(({ credit }) => credit));
  return isBalanced && left.length >= JOURNAL_LINES_MIN ? left : null;
};

/**
 * "Gộp vào bút toán Nháp" (2k) seen from the import whose rows were added: where they are now, in the
 * draft of another making that took them, and whether they go out of it with the import (d11 b).
 */
export const findMergedRowsState = (
  { status, lines }: { status: EJournalEntryStatus; lines: readonly ISharedLine[] },
  entryImportId: string,
): EMergedRowsState => {
  if (!lines.some((line) => line.entryImportId === entryImportId)) {
    return EMergedRowsState.TakenOut;
  }
  return status === EJournalEntryStatus.Draft && findLinesLeft(lines, entryImportId) !== null
    ? EMergedRowsState.Removable
    : EMergedRowsState.Kept;
};

/** A line of the draft the rows are taken out of. */
export interface ITakeOutLine extends ISharedLine, IContraLine, IFileRow {
  id: string;
  contraAccountText: string;
}

/** What taking the rows of an import out changes in the draft that took them. */
export interface IEntryImportTakeOut {
  removedIds: string[];
  totalAmount: Prisma.Decimal;
  /** The lines left whose place or contra accounts are others now, by their new number. */
  changed: Pick<ITakeOutLine, 'id' | 'lineNo' | 'pairNo' | 'contraAccountText'>[];
}

/** The lines and the pairs numbered from 1 again, without a gap. */
const renumber = (lines: readonly ITakeOutLine[]): ITakeOutLine[] => {
  const pairNos = [...new Set(lines.flatMap(({ pairNo }) => pairNo ?? []))];
  return lines.map((line, index) => ({
    ...line,
    lineNo: index + 1,
    pairNo: line.pairNo === null ? null : pairNos.indexOf(line.pairNo) + 1,
  }));
};

/** `lines` in their order. `null` when what would be left is no entry: the rows stay. */
export const composeImportTakeOut = (
  lines: readonly ITakeOutLine[],
  entryImportId: string,
): IEntryImportTakeOut | null => {
  const left = findLinesLeft(lines, entryImportId);
  if (left === null) {
    return null;
  }
  const renumbered = renumber(left);
  const contraTexts = composeContraTexts(withFilePairs(renumbered));
  return {
    removedIds: lines.flatMap(({ id, entryImportId: ofImport }) =>
      ofImport === entryImportId ? [id] : [],
    ),
    totalAmount: totalOf(left),
    changed: left.flatMap((before, index) => {
      const { id, lineNo, pairNo } = renumbered[index] ?? before;
      const contraAccountText = contraTexts[index] ?? '';
      const isSame =
        before.lineNo === lineNo &&
        before.pairNo === pairNo &&
        before.contraAccountText === contraAccountText;
      return isSame ? [] : [{ id, lineNo, pairNo, contraAccountText }];
    }),
  };
};
