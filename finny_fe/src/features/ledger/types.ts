import type { TAccountLedgerExportQuery, TAccountLedgerQuery } from '@finny/shared';

/** The ledger of one account: the account of the path, then the query of the route. */
export type TAccountLedgerRequest = TAccountLedgerQuery & { accountId: string };

/** Its Excel file, which names the partners by the codes on screen. */
export type TAccountLedgerExportRequest = TAccountLedgerExportQuery & { accountId: string };

/** "Xuất Excel" of one table, as the button of its page drives it. */
export interface ILedgerExport<TFilter> {
  /**
   * Asks for the file under the filters on screen and saves it under the name the server gave it.
   * A call while one export runs does nothing.
   */
  start: (filter: TFilter) => void;
  isExporting: boolean;
  /** Why the last export gave no file: branch on its code with `hasErrorCode`. */
  error: Error | null;
  /** Forgets `error`, once its message was read. Starting again forgets it too. */
  clearError: () => void;
}
