import { EJournalEntryStatus } from '@finny/shared';
import { IMisaEarlierRow, IMisaEntryState, isExportedRow } from './misa-export.rules';

/** The labels of the sheet "Thay đổi so với lần xuất trước" (QT-89 j). */
export const EMisaChange = {
  Added: 'ADDED',
  Amended: 'AMENDED',
  Reversed: 'REVERSED',
  Cancelled: 'CANCELLED',
} as const;

export type TMisaChange = (typeof EMisaChange)[keyof typeof EMisaChange];

export interface IMisaComparedEntry {
  entry: IMisaEntryState;
  change: TMisaChange;
}

export interface IMisaComparisonAsk {
  periodId: string;
  /** Closed in the MISA version of the period now. */
  current: readonly IMisaEntryState[];
  /** In an earlier export of the period, but no longer of it: cancelled, or closed elsewhere. */
  gone: readonly IMisaEntryState[];
  /** Every row of these entries in the earlier exports of the company. */
  earlier: readonly IMisaEarlierRow[];
}

const { Reversed, Cancelled } = EJournalEntryStatus;

const groupNewestFirst = (rows: readonly IMisaEarlierRow[]): Map<string, IMisaEarlierRow[]> => {
  const byEntry = new Map<string, IMisaEarlierRow[]>();
  [...rows]
    .sort((a, b) => b.exportNo - a.exportNo)
    .forEach((row) => {
      byEntry.set(row.journalEntryId, [...(byEntry.get(row.journalEntryId) ?? []), row]);
    });
  return byEntry;
};

/**
 * An entry closed in the period, against the last export that gave its data: one that only listed it
 * as amended left MISA with the version before. An amended entry reversed since is "Đã sửa": the
 * figures to type again matter more than the reversal, which is an entry of its own.
 */
const compareCurrent = (
  { checksum, status }: IMisaEntryState,
  rows: readonly IMisaEarlierRow[],
): TMisaChange | null => {
  const last = rows.find(isExportedRow);
  if (last === undefined) return EMisaChange.Added;
  if (last.checksumAtExport !== checksum) return EMisaChange.Amended;
  return status === Reversed && last.statusAtExport !== Reversed ? EMisaChange.Reversed : null;
};

/** An entry out of the period, against the last export of the period that told about it: once. */
const compareGone = (
  { checksum, status }: IMisaEntryState,
  last: IMisaEarlierRow | undefined,
): TMisaChange | null => {
  if (last === undefined) return null;
  if (status === Cancelled) return last.statusAtExport === Cancelled ? null : EMisaChange.Cancelled;
  return last.checksumAtExport === checksum ? null : EMisaChange.Amended;
};

const byPosition = (a: IMisaComparedEntry, b: IMisaComparedEntry): number =>
  a.entry.postingDate.localeCompare(b.entry.postingDate) ||
  a.entry.entryNumberSeq - b.entry.entryNumberSeq ||
  a.entry.entryNumber.localeCompare(b.entry.entryNumber);

/**
 * The second sheet (QT-89 j, m): what changed in the period since its entries were last exported.
 * `null` when the period was never exported, and the file has no such sheet. An entry amended into
 * another period is listed where it was, as amended (M-14).
 */
export const compareWithEarlier = ({
  periodId,
  current,
  gone,
  earlier,
}: IMisaComparisonAsk): IMisaComparedEntry[] | null => {
  const ofPeriod = earlier.filter((row) => row.periodId === periodId);
  if (ofPeriod.length === 0) {
    return null;
  }
  const everywhere = groupNewestFirst(earlier);
  const inPeriod = groupNewestFirst(ofPeriod);
  const label = (entry: IMisaEntryState, change: TMisaChange | null): IMisaComparedEntry[] =>
    change === null ? [] : [{ entry, change }];
  return [
    ...current.flatMap((entry) =>
      label(entry, compareCurrent(entry, everywhere.get(entry.id) ?? [])),
    ),
    ...gone.flatMap((entry) => label(entry, compareGone(entry, inPeriod.get(entry.id)?.[0]))),
  ].sort(byPosition);
};
