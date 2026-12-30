/**
 * FIN-13 UC 4.7 (the ledger), 4.8 and 4.9: what the routes of the ledger of an account, of the
 * trial balance and of the balances by party take and answer. Every figure is of the working
 * company. Amounts in dong are whole numbers; amounts in a foreign currency and rates are decimal
 * strings. Days are `YYYY-MM-DD`.
 *
 * Each of the three has an export (`POST .../export`) that takes the same query as the table it
 * exports and answers the Excel file itself, named in its `Content-Disposition` header.
 */
import type { ISidedAmount } from './journal-entry';
import type { EBooksVersion, IMisaEntryStanding } from './misa-version';
import type { ICodedRef } from './partner';

/** Who a balance by party is kept for (QT-35). */
export const ELedgerPartyKind = {
  Partner: 'PARTNER',
  /** Accounts such as 141 and 334. */
  Employee: 'EMPLOYEE',
} as const;

export type ELedgerPartyKind = (typeof ELedgerPartyKind)[keyof typeof ELedgerPartyKind];

/** What counts for a partner that other partners were merged into (QT-37). */
export const ELedgerPartnerScope = {
  /**
   * The partner kept, with what was posted for the partners merged into it. In a view whose periods
   * were all locked when they were merged, each still stands on its own.
   */
  MergedIntoKept: 'MERGED_INTO_KEPT',
  /** "Theo mã gốc": only what was posted for that very partner (UC 4.7, 4d). */
  OriginalOnly: 'ORIGINAL_ONLY',
} as const;

export type ELedgerPartnerScope = (typeof ELedgerPartnerScope)[keyof typeof ELedgerPartnerScope];

/** "Hiện mã đối tác" of "Sổ chi tiết" (UC 4.7 bước 4): the code a line names its partner by. */
export const ELedgerPartnerCode = {
  /** "Mã hiện tại". */
  Current: 'CURRENT',
  /** "Mã lúc ghi sổ": the one it was posted under. */
  Posted: 'POSTED',
} as const;

export type ELedgerPartnerCode = (typeof ELedgerPartnerCode)[keyof typeof ELedgerPartnerCode];

/** The ledger of an account is not paged: it answers every line of its days, up to this many. */
export const LEDGER_LINES_MAX = 2_000;
/** Longest search text (`q`) of a ledger. */
export const LEDGER_QUERY_MAX_LENGTH = 100;

/** Any two days, both included. */
export interface ILedgerDayRange {
  from: string;
  to: string;
}

/** Whole periods: from the first day of one to the last day of the other. */
export interface ILedgerPeriodRange {
  fromPeriodId: string;
  toPeriodId: string;
}

/** The days a table covers, as the server applied them, and what lies before them. */
export interface ILedgerRange extends ILedgerDayRange {
  /** `from` is the first day of a period: the balance before it is a "Số dư đầu kỳ". */
  startsPeriod: boolean;
  /** `to` is the last day of a period: the balance after it is a "Số dư cuối kỳ". */
  endsPeriod: boolean;
  /**
   * `from` is the first day of the company's first period, or earlier: no period comes before to
   * bring a balance forward, so the opening balance is 0 (QT-33).
   */
  isFirstPeriod: boolean;
  /**
   * The days whose closing balance is the opening balance of these (UC 4.9, 1b): the period before,
   * when `from` starts a period; else the days of its period that come before `from`. `null` when
   * `isFirstPeriod`.
   */
  previousRange: ILedgerDayRange | null;
}

/** The box "Version" above a ledger or a balance table (UC 4.7 bước 14, UC 4.8 bước 1). */
export interface ILedgerVersionAsk {
  /** The original books when left out. */
  version?: EBooksVersion;
}

/** An account as the title of its ledger names it. */
export interface ILedgerAccount extends ICodedRef {
  /** It keeps balances by partner or by employee: the balances by party answer for it. */
  tracksParty: boolean;
  /** Its lines carry an amount in a foreign currency (UC 4.7 bước 6). */
  tracksForeignCurrency: boolean;
}

/** A partner or an employee, as a balance by party names it. */
export interface ILedgerParty extends ICodedRef {
  kind: ELedgerPartyKind;
}

/** What narrows the ledger of an account, besides its days. Each is the id of a record. */
export interface IAccountLedgerFilter {
  /**
   * Part of an entry number, a document number or a description, accents and case ignored. It only
   * hides lines: the balances and the totals stay those of the whole ledger.
   */
  q?: string;
  partnerId?: string;
  /** How `partnerId` is read. `MERGED_INTO_KEPT` when left out. */
  partnerScope?: ELedgerPartnerScope;
  /** Does not apply to payroll lines for a reader who does not see pay (QT-59 d). */
  employeeId?: string;
  departmentId?: string;
  projectId?: string;
  expenseItemId?: string;
  fundSourceId?: string;
}

/** The query of `GET /ledger/accounts/:accountId`: two days or two periods, then the filters. */
export type TAccountLedgerQuery = (ILedgerDayRange | ILedgerPeriodRange) &
  IAccountLedgerFilter &
  ILedgerVersionAsk;

/**
 * The query of the Excel file of a ledger (UC 4.7 bước 13): that of the ledger on screen, and the code
 * it names the partners by. `CURRENT` when left out.
 */
export type TAccountLedgerExportQuery = TAccountLedgerQuery & { partnerCode?: ELedgerPartnerCode };

/** The partner of a line, under both of its codes (FIN-03 UC 4.10 bước 6). */
export interface ILedgerLinePartner extends ICodedRef {
  /** "Mã lúc ghi sổ": differs from `code` after a change of code or a merge. */
  postedCode: string;
}

/** The entry a line is of: what the row links to (UC 4.9 bước 3). */
export interface ILedgerLineEntry {
  id: string;
  entryNumber: string;
  documentNumber: string | null;
}

/** The foreign-currency part of a line, on the side of the line. */
export interface ILedgerLineForeign {
  currencyCode: string;
  amount: string;
  /** `null` on a line of dong alone, such as a revaluation: its foreign amount is 0. */
  exchangeRate: string | null;
}

export interface ILedgerLine {
  /**
   * The id of the journal line, which the page of its entry brings out (UC 4.9 bước 3). A row
   * merged for payroll stands for several lines: it has the id of the first, as on that page.
   */
  id: string;
  entry: ILedgerLineEntry;
  postingDate: string;
  /** Of the line, else of its entry. `null` when `payrollMasked`. */
  description: string | null;
  /** The accounts of the other side, such as "6427, 133" (QT-16). */
  contraAccountText: string;
  /** One of the two is 0, except on a row merged for payroll, which adds up each side. */
  debit: number;
  credit: number;
  /** Of the whole ledger after this line. `null` in a ledger without balances. */
  balance: ISidedAmount | null;
  /** The partner the line counts for, as the `partnerScope` of the query says. */
  partner: ILedgerLinePartner | null;
  employee: ICodedRef | null;
  /** `null` on a line in dong. */
  foreign: ILedgerLineForeign | null;
  /**
   * The lines one payroll entry has on the account, merged into one row for a reader who does not
   * see pay (QT-59 d): no description, no employee. The screen writes "Nhân viên (đã ẩn)".
   */
  payrollMasked: boolean;
  /** How the entry stands in the MISA version; `null` when the ledger is that of the original. */
  misa: IMisaEntryStanding | null;
}

/**
 * `GET /ledger/accounts/:accountId`: "Sổ cái", and "Sổ chi tiết" once a filter narrows it (UC 4.7
 * bước 3 to 6). A parent account holds the lines of all its children (QT-34). More lines than
 * `LEDGER_LINES_MAX` before `q`: `LEDGER_RANGE_TOO_WIDE`.
 *
 * A balance is a side and a size, never a signed number. At 0 the side says nothing.
 */
export interface IAccountLedger {
  account: ILedgerAccount;
  /** The partner or the employee the ledger is narrowed to, as its title names it. */
  party: ILedgerParty | null;
  /** The fund source the ledger is narrowed to, whatever its status. */
  fundSource: ICodedRef | null;
  range: ILedgerRange;
  /**
   * The balance at the end of the day before `range.from`: of the account, or of the party or the
   * fund source the ledger is narrowed to. `null` under a filter by department, project or expense
   * item, as are `closingBalance` and the balance of every line: such a ledger only has movements
   * (UC 4.7, 4a).
   */
  openingBalance: ISidedAmount | null;
  /** The lines `q` keeps, by posting date, then entry number, then line number (QT-38). */
  lines: ILedgerLine[];
  /** How many lines the ledger has before `q`. 0: "Không có phát sinh trong kỳ" (UC 4.7, 3a). */
  lineCount: number;
  /** "Cộng phát sinh": of every line of the ledger, whatever `q` hides. */
  totalDebit: number;
  totalCredit: number;
  closingBalance: ISidedAmount | null;
  /**
   * It has the pay lines the reader may not see of every employee, though an employee, a department
   * or a project was asked for: those filters never narrow such lines (QT-59 d), nor the balances
   * they are in. The answer is the same whoever was asked for: it does not tell whose they are.
   */
  includesHiddenPay: boolean;
}

/**
 * The six figures of a row of the two balance tables, in dong, none negative. A dual account
 * ("Lưỡng tính") shows a debit and a credit balance at once when its parties or its children stand
 * on both sides: the two are never set off against each other. Any other account shows one balance,
 * on the side it stands on, whatever its nature says (QT-73).
 */
export interface IBalanceFigures {
  openingDebit: number;
  openingCredit: number;
  periodDebit: number;
  periodCredit: number;
  closingDebit: number;
  closingCredit: number;
}

/** The same six in one foreign currency, as decimal strings. */
export type TForeignBalanceFigures = Record<keyof IBalanceFigures, string>;

export interface IBalanceRowFigures extends IBalanceFigures {
  /** `null` unless the query names a foreign currency (UC 4.8 bước 6). */
  foreign: TForeignBalanceFigures | null;
}

export interface ITrialBalanceQuery extends ILedgerPeriodRange, ILedgerVersionAsk {
  /** Adds the figures in that currency to every row. The figures in dong stay of all currencies. */
  currencyCode?: string;
  /** "Hiện tài khoản không có số" (UC 4.8, 2a). Off when left out. */
  includeZero?: boolean;
}

export interface ITrialBalanceRow extends IBalanceRowFigures {
  account: ICodedRef;
  /** The account of the row it hangs under; `null` at the top of the tree. */
  parentId: string | null;
  /** 1 at the top of the tree. */
  level: number;
  /** "Xem theo đối tượng": the balances by party answer for the account. */
  tracksParty: boolean;
}

/**
 * `GET /ledger/trial-balance`: "Bảng cân đối số phát sinh" (UC 4.8 bước 1 to 4). The rows come by
 * code, each parent right before its children, so the parent of a row is always among the rows. A
 * parent adds up its children and what is posted on itself: 4111 takes entries, any other account
 * may have had some before it had children (QT-34).
 */
export interface ITrialBalance {
  /** Its days open the ledger a figure leads to (UC 4.9 bước 1). */
  range: ILedgerRange;
  rows: ITrialBalanceRow[];
  /** "Tổng cộng", worked out by the server: the screen adds nothing up. */
  total: IBalanceRowFigures;
}

export interface IPartyBalanceQuery extends ILedgerPeriodRange, ILedgerVersionAsk {
  accountId: string;
  /** Left out: every party the account keeps balances for. */
  partyKind?: ELedgerPartyKind;
  currencyCode?: string;
  /** In whose row a merged partner counts. `MERGED_INTO_KEPT` when left out. */
  partnerScope?: ELedgerPartnerScope;
  /** Also the parties without any figure in the periods. Off when left out. */
  includeZero?: boolean;
}

export interface IPartyBalanceRow extends IBalanceRowFigures {
  /** `null` on the row of what was posted without a party, and when `payrollMasked`. */
  party: ILedgerParty | null;
  /** The one row that stands for every employee, for a reader who does not see pay (QT-59 d). */
  payrollMasked: boolean;
}

/**
 * `GET /ledger/party-balances`: "Số dư theo đối tượng" of one account (UC 4.8 bước 5). An account
 * that keeps no balance by party: `ACCOUNT_NOT_PARTY_TRACKED`.
 */
export interface IPartyBalances {
  account: ILedgerAccount;
  range: ILedgerRange;
  rows: IPartyBalanceRow[];
  /**
   * The row of the account in the trial balance of the same periods (QT-35). An account that is not
   * dual, here or among those under it, is one balance there: the rows then add up to more.
   */
  total: IBalanceRowFigures;
}
