/**
 * "Xuất Excel" of the screen "Nhật ký truy cập" (FIN-21 UC-04). The file is made in the
 * background: the screen asks for the count, starts an export, asks how far it is, then takes the
 * file. Every route needs the View and the Export cells of FIN-21.
 */

/** The most lines a file holds (UC-04, E3). */
export const AUDIT_EXPORT_MAX_ROWS = 1_000_000;

/** The most characters an Excel cell holds (UC-04 step 4). */
export const EXCEL_CELL_MAX_CHARS = 32_767;

/** How often the screen asks whether the file is ready. */
export const AUDIT_EXPORT_POLL_MS = 2_000;

export const EAuditExportStatus = {
  /** Waiting for its turn: one file is written at a time. */
  Pending: 'PENDING',
  Running: 'RUNNING',
  /** The file is in the store and may be taken. */
  Ready: 'READY',
  /** E2: no file. */
  Failed: 'FAILED',
} as const;

export type EAuditExportStatus = (typeof EAuditExportStatus)[keyof typeof EAuditExportStatus];

/** `GET /audit-logs/export/count`: what the confirmation dialog says before anything is made. */
export interface IAuditExportCount {
  /** Counted up to `AUDIT_EXPORT_MAX_ROWS + 1`: a larger number only means "too many". */
  count: number;
  /**
   * The number of the newest line counted. The export takes no line after it, so the file holds
   * the lines the dialog announced. `null` when no line matches.
   */
  upToSeq: number | null;
}

/** `POST /audit-logs/exports` and `GET /audit-logs/exports/:id`. */
export interface IAuditExport {
  id: string;
  status: EAuditExportStatus;
  /** The lines in the file, once it is written. */
  rowCount: number | null;
}
