/**
 * FIN-13: the short lists the entry form and the filters of the books choose from. They are FIN-02
 * catalogues, read for whoever may see the books; FIN-02's own screens have their own routes.
 */
import type { ICodedRef } from './partner';

export interface ICurrencyLookup {
  /** ISO 4217, such as `USD`. */
  code: string;
  name: string;
  /** Digits after the decimal mark of an amount in it. */
  decimals: number;
  /** The accounting currency: dong. */
  isBase: boolean;
}

export const ECashSourceKind = {
  Cash: 'CASH',
  Bank: 'BANK',
  EWallet: 'E_WALLET',
} as const;

export type ECashSourceKind = (typeof ECashSourceKind)[keyof typeof ECashSourceKind];

/** "Nguồn tiền": a cash box, a bank account or an e-wallet of the company. */
export interface ICashSourceLookup extends ICodedRef {
  kind: ECashSourceKind;
  currencyCode: string;
  /** The ledger account its money is kept on. */
  account: ICodedRef;
}

/** "Hạng mục chi phí". The list is flat: `parentId` and `level` say where a row hangs. */
export interface IExpenseItemLookup extends ICodedRef {
  parentId: string | null;
  level: number;
  isDeductible: boolean;
}

export interface IProjectSubItemLookup extends ICodedRef {
  /** Of its cost type, which says it for a line of "Chi phí cho dự án" (UC 4.2, field 8). */
  isDeductible: boolean;
}

export interface IProjectLookup extends ICodedRef {
  /** "Hạng mục con" of the project. */
  subItems: IProjectSubItemLookup[];
}

/** "Chỉ tiêu lưu chuyển tiền": a line of the B03 statement (FIN-02 QT-90 b), as code and name. */
export interface ICashFlowIndicatorLookup extends ICodedRef {
  /** A total line adds others up: it is never chosen for a cash line (UC 4.14, 4b). */
  isTotal: boolean;
}

/**
 * `GET /accounting/lookups`: every row in use, of the working company where the catalogue is per
 * company. Each list is short enough to be sent whole, by code; a select filters it as the user
 * types.
 */
export interface IAccountingLookups {
  documentTypes: ICodedRef[];
  currencies: ICurrencyLookup[];
  cashSources: ICashSourceLookup[];
  expenseItems: IExpenseItemLookup[];
  projects: IProjectLookup[];
  /** Every line of B03, the totals included, by code (chốt 6b A6). */
  cashFlowIndicators: ICashFlowIndicatorLookup[];
}

export interface IEmployeeLookupQuery {
  /** Part of a code or a name, accents and case ignored. Blank: the first employees by code. */
  q: string;
}

/**
 * An employee of the working company, for a line that names one: the short list of FIN-01
 * QT-26.1e, read without View on the employee records.
 */
export interface IEmployeeLookup extends ICodedRef {
  department: ICodedRef | null;
  /** "Đã nghỉ việc", shown beside the name. */
  isResigned: boolean;
}

/** `GET /accounting/lookups/employees` answers this many at most, by code. */
export const EMPLOYEE_LOOKUP_LIMIT = 20;

export const EMPLOYEE_LOOKUP_SEARCH_MAX_LENGTH = 100;

/**
 * FIN-01 QT-43.1b: a resigned employee is offered only when searched for by name, which is the
 * whole code or this many characters of the name.
 */
export const RESIGNED_EMPLOYEE_NAME_SEARCH_MIN_LENGTH = 3;
