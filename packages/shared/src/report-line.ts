import type { ICodedRef } from './partner';

/**
 * FIN-02 report lines (UC 4.5): the lines of the financial statements, loaded by Finny and read
 * only (QT-24), and the rows that say which account each line takes its figure from. Values match
 * the Prisma enums `ReportTemplate`, `ReportLineMethod`, `ReportSign` and `ReportTerm`.
 */

/** The three statements of Circular 99 (4.5 bước 1). */
export const EReportTemplate = {
  B01: 'B01',
  B02: 'B02',
  B03: 'B03',
} as const;

export type EReportTemplate = (typeof EReportTemplate)[keyof typeof EReportTemplate];

/** "Cách lấy số" (Bảng 4.5 dòng 3), in the order of the table. */
export const EReportLineMethod = {
  DebitBalance: 'DEBIT_BALANCE',
  CreditBalance: 'CREDIT_BALANCE',
  NetBalance: 'NET_BALANCE',
  DebitTurnover: 'DEBIT_TURNOVER',
  CreditTurnover: 'CREDIT_TURNOVER',
  DebitBalanceByPartner: 'DEBIT_BALANCE_BY_PARTNER',
  CreditBalanceByPartner: 'CREDIT_BALANCE_BY_PARTNER',
  DebitBalanceByObject: 'DEBIT_BALANCE_BY_OBJECT',
  CreditBalanceByObject: 'CREDIT_BALANCE_BY_OBJECT',
  DebitBalanceBySubAccount: 'DEBIT_BALANCE_BY_SUB_ACCOUNT',
  CreditBalanceBySubAccount: 'CREDIT_BALANCE_BY_SUB_ACCOUNT',
  /** Preloaded rows of B03 only (QT-91 b): the row names no account. */
  CashFlowLine: 'CASH_FLOW_LINE',
  OpeningDebitBalance: 'OPENING_DEBIT_BALANCE',
  OpeningCreditBalance: 'OPENING_CREDIT_BALANCE',
  OpeningDebitBalanceByPartner: 'OPENING_DEBIT_BALANCE_BY_PARTNER',
  OpeningCreditBalanceByPartner: 'OPENING_CREDIT_BALANCE_BY_PARTNER',
  DebitTurnoverExclClosing: 'DEBIT_TURNOVER_EXCL_CLOSING',
  CreditTurnoverExclClosing: 'CREDIT_TURNOVER_EXCL_CLOSING',
} as const;

export type EReportLineMethod = (typeof EReportLineMethod)[keyof typeof EReportLineMethod];

/** "Dấu" (Bảng 4.5 dòng 5). */
export const EReportSign = {
  Plus: 'PLUS',
  Minus: 'MINUS',
} as const;

export type EReportSign = (typeof EReportSign)[keyof typeof EReportSign];

/** "Kỳ hạn" (Bảng 4.5 dòng 6). */
export const EReportTerm = {
  Short: 'SHORT',
  Long: 'LONG',
  CashEquivalent: 'CASH_EQUIVALENT',
  None: 'NONE',
} as const;

export type EReportTerm = (typeof EReportTerm)[keyof typeof EReportTerm];

/** QT-91 c: B03 "Tiền và tương đương tiền đầu kỳ" follows line 110 of B01 and has no row. */
export const OPENING_CASH_LINE_CODE = '60';

/** B03 "Ảnh hưởng của thay đổi tỷ giá hối đoái quy đổi ngoại tệ" (FIN-13 QT-78). */
export const EXCHANGE_EFFECT_LINE_CODE = '61';

/** A line of a statement, as the tree of 4.5 bước 2 shows it. */
export interface IReportLine {
  id: string;
  template: EReportTemplate;
  code: string;
  name: string;
  /** The line above it (QT-24 e); always `null` on B02 and B03. */
  parentId: string | null;
  isTotal: boolean;
  /** Set on a total line only. */
  formula: string | null;
  /** "Ghi âm": the figure is shown in brackets. */
  isNegative: boolean;
  /** "Số dòng tài khoản đã gắn". */
  accountCount: number;
  /** Rows may be added: not to a total line, nor to any line of B03 (QT-24 a). */
  isAssignable: boolean;
}

/** A row under a line (4.5 bước 3). */
export interface IReportLineAccount {
  id: string;
  /** `null` exactly on the preloaded rows of B03: every cash account. */
  account: ICodedRef | null;
  method: EReportLineMethod;
  contraAccount: ICodedRef | null;
  sign: EReportSign;
  term: EReportTerm;
  isSeeded: boolean;
  updatedAt: string;
}

/** "Thêm dòng" (Bảng 4.5). `null` in a required field is refused with 5c. */
export interface IReportLineAccountInput {
  accountId: string | null;
  method: EReportLineMethod | null;
  contraAccountId: string | null;
  sign: EReportSign | null;
  term: EReportTerm | null;
}

/** "Sửa": whoever saved first keeps the row, a save of an older reading is refused. */
export interface IUpdateReportLineAccountInput extends IReportLineAccountInput {
  expectedUpdatedAt: string;
}

/** The required fields of Bảng 4.5 in the order 5c names them (issue #69 dòng 16). */
export const REPORT_LINE_ACCOUNT_REQUIRED_FIELDS = ['accountId', 'method', 'sign', 'term'] as const;

export type TReportLineAccountRequiredField = (typeof REPORT_LINE_ACCOUNT_REQUIRED_FIELDS)[number];

const LEADING_NUMBER = /^\d+\.\s+/;

/**
 * The name of a line without the number the printed statement puts before it: "2. Tiền chi trả cho
 * người cung cấp" is named "02 Tiền chi trả cho người cung cấp" beside its code (Bảng 4.19b).
 */
export const getReportLineTitle = (name: string): string => name.replace(LEADING_NUMBER, '');
