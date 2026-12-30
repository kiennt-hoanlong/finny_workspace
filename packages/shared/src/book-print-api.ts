/**
 * FIN-13 UC 4.7 bước 7, 9 and 10, UC 4.8 bước 7: what the routes that print answer, "Sổ Nhật ký
 * chung" (mẫu S03a-DN), "Sổ cái" and "Sổ chi tiết" (mẫu S03b-DN), "Bảng cân đối số phát sinh", "Số
 * dư theo đối tượng", the list of the cancelled entries and "Phiếu kế toán". A print holds every row
 * at once, in the order of the screen, and leaves a line "In" in the audit log (FIN-21). Amounts in
 * dong are whole numbers. A day is `YYYY-MM-DD`; a moment is an ISO 8601 string.
 */
import type {
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IGeneralJournalQuery,
  IJournalEntryListItem,
} from './general-journal-api';
import type { IJournalEntryDetail } from './journal-entry-detail';
import type { IAccountLedger, IPartyBalances, ITrialBalance } from './ledger-api';
import type { EBooksVersion } from './misa-version';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** The most rows one print holds, some 300 sheets. Ours: the spec sets no limit. */
export const BOOK_PRINT_ROWS_MAX = 10_000;

/** What the head of every print says. */
export interface IBookPrintHead {
  /** The company the rows are of. */
  companyName: string;
  /** The name of whoever printed it. */
  printedBy: string;
  printedAt: string;
}

/** `POST /general-journal/prints`: the filters of the journal, without a page. */
export type TGeneralJournalPrintInput = Omit<IGeneralJournalQuery, 'page'>;

export interface IGeneralJournalPrintLine extends Pick<
  IGeneralJournalLine,
  | 'entryId'
  | 'entryNumber'
  | 'lineNo'
  | 'postingDate'
  | 'documentNumber'
  | 'description'
  | 'debit'
  | 'credit'
> {
  accountCode: string;
}

/** What the filters asked for by id are called, for the head of the print; `null`: one not on. */
export interface IGeneralJournalPrintFilters {
  account: ICodedRef | null;
  documentType: ICodedRef | null;
  partner: ICodedRef | null;
  employee: ICodedRef | null;
  createdBy: IUserRef | null;
}

export interface IGeneralJournalPrint
  extends
    IBookPrintHead,
    Pick<IGeneralJournalMeta, 'range' | 'totalDebit' | 'totalCredit' | 'includesHiddenPay'> {
  filters: IGeneralJournalPrintFilters;
  /** A period of these days is open: the print says that its figures may still change. */
  hasOpenPeriod: boolean;
  lines: IGeneralJournalPrintLine[];
}

/** What narrows a ledger, by code and name; `null`: what does not. */
export interface IAccountLedgerPrintFilters {
  partner: ICodedRef | null;
  employee: ICodedRef | null;
  department: ICodedRef | null;
  project: ICodedRef | null;
  expenseItem: ICodedRef | null;
  fundSource: ICodedRef | null;
}

/**
 * `POST /ledger/accounts/:accountId/prints`, under `TAccountLedgerExportQuery`: "Sổ cái", or "Sổ chi
 * tiết" once a filter narrows it. One without a line is printed too: its balances still stand (UC
 * 4.7, 3a).
 */
export interface IAccountLedgerPrint extends IBookPrintHead {
  ledger: IAccountLedger;
  /** Those that applied: a reader who may not see pay cannot narrow 334 to a person (QT-59 d). */
  filters: IAccountLedgerPrintFilters;
  /** A period of these days is open: the print says that its figures may still change. */
  hasOpenPeriod: boolean;
}

/**
 * `POST /ledger/trial-balance/prints`, under `ITrialBalanceQuery` (UC 4.8 bước 7). Every account of the
 * table is on it, those folded under their parent on screen too, as in its Excel file.
 */
export interface ITrialBalancePrint extends IBookPrintHead {
  balance: ITrialBalance;
  /** A period of the table is open: the print says that its figures may still change. */
  hasOpenPeriod: boolean;
}

/** `POST /ledger/party-balances/prints`, under `IPartyBalanceQuery` (UC 4.8 bước 7). */
export interface IPartyBalancesPrint extends IBookPrintHead {
  /** As the screen has them: the employees are one row for a reader who may not see pay (QT-59 d). */
  balances: IPartyBalances;
  /** A period of the table is open: the print says that its figures may still change. */
  hasOpenPeriod: boolean;
}

/** `POST /journal-entries/:id/prints`: "In phiếu kế toán" of an entry, whatever its status. */
export interface IJournalEntryPrintInput {
  /** The version of the books whose content is printed; the original when left out. */
  version?: EBooksVersion;
}

/** The entry as its page in that version shows it to the reader: pay hidden there is hidden here. */
export interface IJournalEntryPrint extends IBookPrintHead {
  entry: IJournalEntryDetail;
}

/** `POST /journal-entries/cancelled-prints`: every cancelled entry of a fiscal year. */
export interface ICancelledEntriesPrintInput {
  fiscalYear: number;
}

export interface ICancelledEntryPrintRow extends Pick<
  IJournalEntryListItem,
  | 'id'
  | 'entryNumber'
  | 'postingDate'
  | 'documentNumber'
  | 'description'
  | 'totalAmount'
  | 'cancelledBy'
  | 'cancelledAt'
  | 'cancelReason'
> {
  documentTypeName: string | null;
}

export interface ICancelledEntriesPrint extends IBookPrintHead {
  fiscalYear: number;
  entries: ICancelledEntryPrintRow[];
}
