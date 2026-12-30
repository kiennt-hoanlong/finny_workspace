/**
 * FIN-02 chart of accounts (UC 4.1, 4.2): the values and shapes the backend and the frontend both
 * use. Their types match the enums Prisma generates, so a value added on one side only stops the
 * build.
 */
import type { IApiErrorDetail } from './api-response';
import type { ECatalogStatusFilter } from './sample-entry';

export const EAccountType = {
  Asset: 'ASSET',
  Liability: 'LIABILITY',
  Equity: 'EQUITY',
  Revenue: 'REVENUE',
  Expense: 'EXPENSE',
  OtherIncome: 'OTHER_INCOME',
  OtherExpense: 'OTHER_EXPENSE',
  Result: 'RESULT',
} as const;

export type EAccountType = (typeof EAccountType)[keyof typeof EAccountType];

export const EBalanceNature = {
  Debit: 'DEBIT',
  Credit: 'CREDIT',
  Both: 'BOTH',
} as const;

export type EBalanceNature = (typeof EBalanceNature)[keyof typeof EBalanceNature];

/**
 * "Kỳ hạn" of an account: which terms its rows on a report may take (Bảng 4.5 trường 6). No screen
 * shows it.
 */
export const EAccountTermSplit = {
  /** "Không tách". */
  None: 'NONE',
  /** "Tách": Ngắn hạn, Dài hạn. */
  Split: 'SPLIT',
  /** "Tách, có Tương đương tiền". */
  SplitWithCashEquivalent: 'SPLIT_WITH_CASH_EQUIVALENT',
} as const;

export type EAccountTermSplit = (typeof EAccountTermSplit)[keyof typeof EAccountTermSplit];

/** "Nguồn ngày đến hạn": where the due date of what is left on a split account comes from. */
export const EAccountDueDateSource = {
  /** "Hạn thanh toán, tự tính theo số ngày Phải thu". */
  PaymentTermReceivable: 'PAYMENT_TERM_RECEIVABLE',
  /** "Hạn thanh toán, tự tính theo số ngày Phải trả". */
  PaymentTermPayable: 'PAYMENT_TERM_PAYABLE',
  /** "Hạn thanh toán, nhập tay". */
  PaymentTermManual: 'PAYMENT_TERM_MANUAL',
  /** "Lịch phân bổ". */
  AllocationSchedule: 'ALLOCATION_SCHEDULE',
  /** "Lịch trả nợ khoản vay". */
  LoanRepaymentSchedule: 'LOAN_REPAYMENT_SCHEDULE',
  /** "Danh sách tiền gửi có kỳ hạn". */
  TermDepositList: 'TERM_DEPOSIT_LIST',
} as const;

export type EAccountDueDateSource =
  (typeof EAccountDueDateSource)[keyof typeof EAccountDueDateSource];

/** Whether the account has a due date field on its journal lines (Bảng 4.2b trường 16). */
export const hasDueDateField = (source: EAccountDueDateSource | null): boolean =>
  source === EAccountDueDateSource.PaymentTermReceivable ||
  source === EAccountDueDateSource.PaymentTermPayable ||
  source === EAccountDueDateSource.PaymentTermManual;

/** Which credit-days field auto-fills the due date, or `null` for manual / no source. */
export const dueDateCreditDaysField = (
  source: EAccountDueDateSource | null,
): 'receivableCreditDays' | 'payableCreditDays' | null => {
  if (source === EAccountDueDateSource.PaymentTermReceivable) return 'receivableCreditDays';
  if (source === EAccountDueDateSource.PaymentTermPayable) return 'payableCreditDays';
  return null;
};

/** QT-81: how a hand-made journal line into the account is controlled, loosest first. */
export const EManualControlLevel = {
  Free: 'FREE',
  Sensitive: 'SENSITIVE',
  Blocked: 'BLOCKED',
} as const;

export type EManualControlLevel = (typeof EManualControlLevel)[keyof typeof EManualControlLevel];

/** The order of `EManualControlLevel`, loosest first: a child is never looser than its parent. */
export const MANUAL_CONTROL_LEVELS = [
  EManualControlLevel.Free,
  EManualControlLevel.Sensitive,
  EManualControlLevel.Blocked,
] as const;

/** QT-81: whether `level` is looser than `than`, as a child may never be looser than its parent. */
export const isLooserControlLevel = (
  level: EManualControlLevel,
  than: EManualControlLevel,
): boolean => MANUAL_CONTROL_LEVELS.indexOf(level) < MANUAL_CONTROL_LEVELS.indexOf(than);

/** The status of a FIN-02 catalogue entry. */
export const ECatalogStatus = {
  Active: 'ACTIVE',
  Inactive: 'INACTIVE',
} as const;

export type ECatalogStatus = (typeof ECatalogStatus)[keyof typeof ECatalogStatus];

/** Bảng 4.2 row 1: shared by the whole group, or a company's own. */
export const EAccountScope = {
  Shared: 'SHARED',
  Company: 'COMPANY',
} as const;

export type EAccountScope = (typeof EAccountScope)[keyof typeof EAccountScope];

/** The tracking dimensions of Bảng 4.2 rows 11 to 17: a child inherits every one its parent has. */
export const ACCOUNT_TRACKING_FIELDS = [
  'tracksPartner',
  'tracksForeignCurrency',
  'requiresEmployee',
  'requiresDepartment',
  'requiresProject',
  'requiresExpenseItem',
  'requiresCashSource',
] as const;

export type TAccountTrackingField = (typeof ACCOUNT_TRACKING_FIELDS)[number];

export type TAccountTracking = Record<TAccountTrackingField, boolean>;

/**
 * FIN-02, "Tài khoản gắn với nguồn tiền": a fund source in a foreign currency goes on 1112, 1122 and
 * the accounts under them, one in dong on the rest of 111 and 112. Read by number, as it says.
 */
const FOREIGN_CASH_ACCOUNT_CODES: readonly string[] = ['1112', '1122'];

export type TAccountCurrencyFields = Pick<
  IAccountView,
  'code' | 'tracksForeignCurrency' | 'requiresCashSource'
>;

/**
 * "Theo dõi nguyên tệ" as the lines of an entry read it (FIN-13): in a foreign-currency entry a line
 * of the account has a foreign amount beside its dong. An account of fund sources in dong has none,
 * whatever its own box says: 1111 and 1121 came with the box on, taken from 111 and 112 (QT-08), and
 * so does any account a company opens beside them.
 */
export const takesForeignAmount = ({
  code,
  tracksForeignCurrency,
  requiresCashSource,
}: TAccountCurrencyFields): boolean =>
  tracksForeignCurrency &&
  (!requiresCashSource || FOREIGN_CASH_ACCOUNT_CODES.some((group) => code.startsWith(group)));

/** "Tài khoản tiền ngoại tệ" (FIN-13): 1112, 1122 and the accounts under them. */
export const isForeignCashAccount = (account: TAccountCurrencyFields): boolean =>
  account.requiresCashSource && takesForeignAmount(account);

/** QT-05: digits only. */
export const ACCOUNT_CODE_PATTERN = /^[0-9]+$/;
export const ACCOUNT_CODE_MAX_LENGTH = 20;
export const ACCOUNT_NAME_MAX_LENGTH = 255;
/** Longest search text (`q`) of the chart. */
export const ACCOUNT_QUERY_MAX_LENGTH = 100;

/** QT-64: the account stays postable even with children (41111, 41112). */
export const ALWAYS_POSTABLE_ACCOUNT_CODE = '4111';

export interface IAccountView extends TAccountTracking {
  id: string;
  code: string;
  name: string;
  nameEn: string | null;
  parentId: string | null;
  level: number;
  type: EAccountType;
  /** Empty for a seeded account until the BA's full seed file is loaded. */
  balanceNature: EBalanceNature | null;
  isForeignMonetaryItem: boolean;
  postingLocked: boolean;
  manualControlLevel: EManualControlLevel;
  status: ECatalogStatus;
  /** This and the two below are for the reports: shown on no screen, sent by no form. */
  termSplit: EAccountTermSplit;
  /** "Lấy số từng tài khoản chi tiết". */
  balanceBySubAccount: boolean;
  dueDateSource: EAccountDueDateSource | null;
  /** A company's own account ("Riêng"), not one shared by the group. */
  isOwn: boolean;
  /** "Được hạch toán" at the working company (QT-07, QT-64). */
  isPostable: boolean;
  updatedAt: string;
}

export interface IAccountListFilter {
  q?: string;
  type?: EAccountType;
  /**
   * Left out: active accounts only (UC 4.1 bước 1), as the account choices of other screens ask.
   */
  status?: ECatalogStatusFilter;
  isPostable?: boolean;
  postingLocked?: boolean;
  ownOnly?: boolean;
}

export interface ICreateAccountInput extends Partial<TAccountTracking> {
  scope: EAccountScope;
  parentId?: string | null;
  code: string;
  name: string;
  nameEn?: string | null;
  type: EAccountType;
  balanceNature: EBalanceNature;
  isForeignMonetaryItem?: boolean;
  postingLocked?: boolean;
  /** Left out: the parent's level. Set only with the "Đổi chính sách" cell (QT-81). */
  manualControlLevel?: EManualControlLevel;
  /** 4d: "Thêm" was chosen, the parent has entries and takes no new one from now on (QT-09 b). */
  acknowledgeParentEntries?: boolean;
  /**
   * UC 4.2 nhánh 4e: sent again after the warning, with either button ("Vẫn lưu", "Khai báo quy
   * chế"); without it, a company that has no regulation on accounts gets the warning first.
   */
  acknowledgeMissingRegulation?: boolean;
  /** 4e: "Khai báo quy chế" was chosen; only "Vẫn lưu" goes in the exception report (QT-85). */
  isDeclaringRegulation?: boolean;
}

export interface IUpdateAccountInput extends Partial<TAccountTracking> {
  /** `updatedAt` of the account the form was opened with: a newer one is refused. */
  expectedUpdatedAt: string;
  name?: string;
  nameEn?: string | null;
  isForeignMonetaryItem?: boolean;
  /**
   * `false` lifts the lock: it needs `unlockRegulationId` (luồng sửa 3a, QT-11 c) and the caller's
   * password (mục 2.3 dòng 13).
   */
  postingLocked?: boolean;
  unlockRegulationId?: string | null;
  /** Needs the "Đổi chính sách" cell (QT-81, 3c). */
  manualControlLevel?: EManualControlLevel;
}

/** One row of the Excel export (UC 4.1 bước 6). */
export interface IAccountExport {
  companyName: string;
  exportedAt: string;
  exportedBy: string;
  rows: IAccountView[];
}

/**
 * The accounts below one that a stricter control level would raise with it (QT-81 c): what the
 * confirm dialog of "Sửa" names before saving (issue #14). The codes of the shared accounts and
 * of the companies where the reader holds FIN-02 View, in order; the own accounts of the other
 * companies are only counted.
 */
export interface IAccountRaisePreview {
  codes: string[];
  otherCompanyCount: number;
}

/** UC 4.2 nhánh 1a: what is left on an account, by the first of these that is. */
export const EAccountBalanceLeft = {
  /** In dong, at the working company. */
  Total: 'TOTAL',
  /** Nothing in all, but one party still owes or is owed. */
  Party: 'PARTY',
  /** Nothing in dong, but something in a foreign currency. */
  Currency: 'CURRENCY',
  /** Whatever it is, at another company the user views. */
  OtherCompany: 'OTHER_COMPANY',
  /** Only at a company the user does not view, which is not named. */
  HiddenCompany: 'HIDDEN_COMPANY',
} as const;

export type EAccountBalanceLeft = (typeof EAccountBalanceLeft)[keyof typeof EAccountBalanceLeft];

/** UC 4.2 nhánh 1c: the catalogues whose entries in use keep an account in use, in this order. */
export const EAccountCatalogue = {
  ExpenseItem: 'EXPENSE_ITEM',
  SampleEntry: 'SAMPLE_ENTRY',
  CashSource: 'CASH_SOURCE',
} as const;

export type EAccountCatalogue = (typeof EAccountCatalogue)[keyof typeof EAccountCatalogue];

/** The entries of one catalogue that use an account: one of the `details` of 1c. */
export interface IAccountCatalogueUse extends IApiErrorDetail {
  code: EAccountCatalogue;
  /** All of them, those of a company the user does not view included. */
  count: number;
  /** Only those the user may view. */
  entries: { code: string; name: string }[];
}

/** Why an account is not put out of use (QT-10): the `details` of `ACCOUNT_HAS_BALANCE`. */
export interface IAccountBalanceRefusal extends IApiErrorDetail {
  code: EAccountBalanceLeft;
  accountId: string;
  accountCode: string;
  /** `null` for a company the user does not view. */
  companyName: string | null;
  /**
   * What is left, of `TOTAL`, `PARTY` and `CURRENCY`: debit is positive, in dong or in the currency
   * named. `null` for someone without View of FIN-13, who has no "Xem sổ" either.
   */
  left: {
    amount: number;
    partyName: string | null;
    currency: { code: string; decimals: number } | null;
  } | null;
}
