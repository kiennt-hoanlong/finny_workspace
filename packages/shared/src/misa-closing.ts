/** FIN-13 UC 4.19: "Chốt version MISA", which makes the entries of a period ready for the export. */
import type { IMisaEntryRead, IMisaEntryStanding } from './misa-version';

/** Ours: what one closing holds, several times the entries of a busy month. */
export const MISA_CLOSING_ENTRIES_MAX = 20_000;
/** The largest JSON body `POST /misa-closings` takes: that many entries of about 100 bytes each. */
export const MISA_CLOSING_MAX_BODY_BYTES = 2 * 1024 * 1024;

/**
 * An entry "Chưa chốt" of a period (`GET /misa-closings/open-entries`, in the order of the books),
 * with the content it has in the MISA version.
 */
export interface IMisaOpenEntry extends IMisaEntryRead {
  id: string;
  entryNumber: string;
  postingDate: string;
  description: string;
  totalAmount: number;
  standing: IMisaEntryStanding;
}

/** An entry of that list, as it was read. */
export interface IMisaClosingEntry extends IMisaEntryRead {
  id: string;
  /** "Để lại": it stays open, under the label "Để lại, chưa chốt". */
  isLeftOpen: boolean;
}

/**
 * The body of `POST /misa-closings`. All of it is done or none: refused with
 * `MISA_CLOSING_NOTHING_TO_CLOSE`, `MISA_ENTRY_CHANGED`, `MISA_ENTRY_CHANGED_BY_YOU`,
 * `MISA_ENTRY_HANDLED`, `MISA_ENTRY_NEEDS_REVIEW`, `MISA_ENTRY_NOT_FOUND`.
 */
export interface ICloseMisaPeriodInput {
  periodId: string;
  /** Every entry of the list. One posted since stays open, without the label. */
  entries: IMisaClosingEntry[];
}

export interface IMisaClosingResult {
  periodId: string;
  closedCount: number;
  leftOpenCount: number;
}
