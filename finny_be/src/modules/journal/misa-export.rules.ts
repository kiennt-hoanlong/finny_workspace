import {
  EJournalEntryStatus,
  EMisaExportBlockerCode,
  EMisaExportSheet,
  IMisaExportBlocker,
} from '@finny/shared';
import { IJournalPair } from './journal-pairs.rules';
import { IMisaPairableLine, splitIntoMisaPairs } from './misa-export-pairs.rules';
import { IMisaVoucherRow } from './misa-export-template';

/** An entry as far as "has it changed since" goes. */
export interface IMisaEntryState {
  id: string;
  entryNumber: string;
  entryNumberSeq: number;
  postingDate: string;
  status: EJournalEntryStatus;
  /** Of the content the MISA version gives it. */
  checksum: string;
}

export interface IMisaEntryLine extends IMisaPairableLine {
  /** Of Finny, and MISA takes it as it is. */
  accountCode: string;
  /**
   * The code the partner has today, of a merged one the code of the partner kept; or the code of
   * the employee.
   */
  partyCode: string | null;
  description: string | null;
}

/** An entry with the content the MISA version gives it, its lines in order. */
export interface IMisaPeriodEntry extends IMisaEntryState {
  documentDate: string;
  documentNumber: string;
  description: string;
  currencyCode: string;
  lines: IMisaEntryLine[];
}

/** An entry in an earlier export of the company. */
export interface IMisaEarlierRow {
  journalEntryId: string;
  exportNo: number;
  periodId: string;
  sheet: EMisaExportSheet;
  checksumAtExport: string;
  statusAtExport: EJournalEntryStatus;
}

export interface IMisaPlannedEntry {
  entry: IMisaPeriodEntry;
  /** The first export that held the entry; `null` when this one is it (QT-89, "Xuất lại"). */
  firstExportNo: number | null;
  rows: IMisaVoucherRow[];
}

/** What the first sheet of an export of the period holds, or why there can be none. */
export interface IMisaExportPlan {
  blockers: IMisaExportBlocker[];
  entries: IMisaPlannedEntry[];
  /** Lines of the entries, not rows of the file: "Kỳ 01/2027: 11 dòng bút toán" (FIN-02). */
  lineCount: number;
}

const { NoEntries, NothingNew } = EMisaExportBlockerCode;

const blockedPeriod = (code: EMisaExportBlockerCode): IMisaExportPlan => ({
  blockers: [{ code, accountCode: null, postingDate: null }],
  entries: [],
  lineCount: 0,
});

/** Whether the export gave the data of the entry, not just its number and what became of it. */
export const isExportedRow = ({ sheet }: Pick<IMisaEarlierRow, 'sheet'>): boolean =>
  sheet !== EMisaExportSheet.CompareOnly;

/** By entry, the first export that held it, whatever the period it was made for. */
export const composeFirstExportNos = (rows: readonly IMisaEarlierRow[]): Map<string, number> => {
  const first = new Map<string, number>();
  rows.filter(isExportedRow).forEach(({ journalEntryId, exportNo }) => {
    first.set(journalEntryId, Math.min(first.get(journalEntryId) ?? exportNo, exportNo));
  });
  return first;
};

/** How many of the pairs each line is in. */
const countPairs = (pairs: readonly IJournalPair[]): Map<number, number> => {
  const counts = new Map<number, number>();
  pairs.forEach(({ debitLineNo, creditLineNo }) => {
    [debitLineNo, creditLineNo].forEach((lineNo) => {
      counts.set(lineNo, (counts.get(lineNo) ?? 0) + 1);
    });
  });
  return counts;
};

/**
 * The rows of an entry on the first sheet: one for each debit against a credit (QT-16), and one more
 * for an exchange difference between the same two lines.
 */
const composeVoucherRows = (entry: IMisaPeriodEntry): IMisaVoucherRow[] => {
  const pairs = splitIntoMisaPairs(entry.lines);
  const lines = new Map(entry.lines.map((line) => [line.lineNo, line]));
  const counts = countPairs(pairs);
  const pairsOf = (lineNo: number): number => counts.get(lineNo) ?? 0;
  return pairs.map(({ debitLineNo, creditLineNo, amount, foreign }) => {
    const [debit, credit] = [lines.get(debitLineNo), lines.get(creditLineNo)];
    // Of the two lines of a pair, the one that tells it from the other pairs of the entry.
    const isOfDebit = pairsOf(debitLineNo) <= pairsOf(creditLineNo);
    const [detail, other] = isOfDebit ? [debit, credit] : [credit, debit];
    return {
      postingDate: entry.postingDate,
      documentDate: entry.documentDate,
      documentNumber: entry.documentNumber,
      entryDescription: entry.description,
      description: detail?.description ?? other?.description ?? entry.description,
      debitAccountCode: debit?.accountCode ?? '',
      creditAccountCode: credit?.accountCode ?? '',
      amount,
      currencyCode: entry.currencyCode,
      foreign,
      debitPartyCode: debit?.partyCode ?? null,
      creditPartyCode: credit?.partyCode ?? null,
    };
  });
};

export interface IMisaExportAsk {
  /** The entries closed in the MISA version of the period, in the order of the file. */
  entries: readonly IMisaPeriodEntry[];
  onlyNew: boolean;
  firstExportNos: ReadonlyMap<string, number>;
}

/** QT-89: every entry asked for goes on the first sheet with the accounts of Finny, 243 too. */
export const planMisaExport = ({
  entries,
  onlyNew,
  firstExportNos,
}: IMisaExportAsk): IMisaExportPlan => {
  if (entries.length === 0) {
    return blockedPeriod(NoEntries);
  }
  const asked = onlyNew ? entries.filter(({ id }) => !firstExportNos.has(id)) : entries;
  if (asked.length === 0) {
    return blockedPeriod(NothingNew);
  }
  const planned = asked.map((entry): IMisaPlannedEntry => ({
    entry,
    firstExportNo: firstExportNos.get(entry.id) ?? null,
    rows: composeVoucherRows(entry),
  }));
  return {
    blockers: [],
    entries: planned,
    lineCount: asked.reduce((total, { lines }) => total + lines.length, 0),
  };
};
