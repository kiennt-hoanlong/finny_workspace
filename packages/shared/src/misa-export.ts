/** FIN-13 UC 4.7 step 11, FIN-02 QT-89: the export of the general journal to MISA. */
import type { IUserRef } from './user';

/** The sheet of the file an entry is on. */
export const EMisaExportSheet = {
  /** Rows to import into MISA. */
  Main: 'MAIN',
  /** To type into MISA by hand: only in exports made before the MISA version of the books. */
  Manual: 'MANUAL',
  /** Only compared with the export before. */
  CompareOnly: 'COMPARE_ONLY',
} as const;

export type EMisaExportSheet = (typeof EMisaExportSheet)[keyof typeof EMisaExportSheet];

/** The body of `POST /misa-exports/check` and of `POST /misa-exports`. */
export interface IMisaExportInput {
  periodId: string;
  /** "Chỉ xuất bút toán chưa từng xuất sang MISA" (QT-89 j). */
  onlyNew: boolean;
}

/** Why a period cannot be exported as asked (UC 4.7, 11a, 11d). */
export const EMisaExportBlockerCode = {
  /** 11a: no entry of the period is closed in the MISA version. */
  NoEntries: 'NO_ENTRIES',
  /** 11d: `onlyNew`, and every closed entry of the period is in an export already. */
  NothingNew: 'NOTHING_NEW',
} as const;

export type EMisaExportBlockerCode =
  (typeof EMisaExportBlockerCode)[keyof typeof EMisaExportBlockerCode];

/**
 * `accountCode` and `postingDate` are always `null`: no account stops an export (QT-89). Only for a
 * page opened before v0.4.0, which refuses an answer without them: the release after can leave them
 * out.
 */
export interface IMisaExportBlocker {
  code: EMisaExportBlockerCode;
  accountCode?: null;
  postingDate?: null;
}

/** What to ask the user about before the export goes on. It does not stop it. */
export const EMisaExportNoticeCode = {
  /** 11e: a period entered after the fact, which MISA already holds (QT-89 o). */
  CatchUpPeriod: 'CATCH_UP_PERIOD',
} as const;

export type EMisaExportNoticeCode =
  (typeof EMisaExportNoticeCode)[keyof typeof EMisaExportNoticeCode];

export interface IMisaExportNotice {
  code: EMisaExportNoticeCode;
}

/** `POST /misa-exports/check`: what an export of the period would find. Nothing is made. */
export interface IMisaExportCheck {
  entryCount: number;
  /** Of those entries, as the journal lists them: the file has a row for each debit and credit. */
  lineCount: number;
  /** Not empty: `POST /misa-exports` would refuse to make the export. */
  blockers: IMisaExportBlocker[];
  notices: IMisaExportNotice[];
}

/** `GET /misa-exports/new-partners?periodId=` (UC 4.7 step 11, QT-89): asked before an export. */
export interface IMisaNewPartners {
  /** An entry of the period names a partner added to Finny since the period began. */
  hasNewPartners: boolean;
}

/**
 * One export (QT-89 g): what `POST /misa-exports` answers, with an `Idempotency-Key` header, and a
 * row of `GET /misa-exports`. Its file is read from `GET /misa-exports/:id/file`.
 */
export interface IMisaExport {
  id: string;
  /** Counts up within the company. */
  exportNo: number;
  periodId: string;
  onlyNew: boolean;
  entryCount: number;
  /** As in `IMisaExportCheck`. The oldest exports hold the number of rows of their file. */
  lineCount: number;
  /** Entries to type into MISA by hand: 0 since the export reads the MISA version of the books. */
  manualEntryCount: number;
  /** Company code, period and moment of the export (QT-89 f). */
  fileName: string;
  exportedBy: IUserRef;
  exportedAt: string;
}

/** `GET /misa-exports` (QT-89 k): the exports of the company, newest first. */
export interface IMisaExportListQuery {
  /** From 1. */
  page?: number;
  /** Left out: of every period. */
  periodId?: string;
}
