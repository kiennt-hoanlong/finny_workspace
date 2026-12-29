import { EAccountTermSplit, EBalanceNature } from './account';
import type { IAccountView } from './account';
import { EReportLineMethod, EReportTemplate, EReportTerm } from './report-line';

/**
 * Which "Cách lấy số" and "Kỳ hạn" an account may take (FIN-02 QT-26, Bảng 4.5 trường 3, 6), read
 * from the account itself, never from its number or the accounts above it: a new child has the
 * values of its parent. The one place these rules are written: the backend refuses by them, the
 * form offers by them, and a test checks the preloaded rows by them.
 */

/** What the rules read of an account. */
export type TReportAccount = Pick<
  IAccountView,
  'balanceNature' | 'termSplit' | 'balanceBySubAccount'
>;

const {
  DebitTurnover,
  CreditTurnover,
  DebitTurnoverExclClosing,
  CreditTurnoverExclClosing,
  DebitBalanceBySubAccount,
  CreditBalanceBySubAccount,
  CashFlowLine,
} = EReportLineMethod;

const TURNOVER_METHODS: ReadonlySet<EReportLineMethod> = new Set([
  DebitTurnover,
  CreditTurnover,
  DebitTurnoverExclClosing,
  CreditTurnoverExclClosing,
]);

/** QT-26 b: per partner or per object, and the turnovers, which net nothing out. */
const DUAL_BALANCE_METHODS: ReadonlySet<EReportLineMethod> = new Set([
  ...TURNOVER_METHODS,
  EReportLineMethod.DebitBalanceByPartner,
  EReportLineMethod.CreditBalanceByPartner,
  EReportLineMethod.DebitBalanceByObject,
  EReportLineMethod.CreditBalanceByObject,
  EReportLineMethod.OpeningDebitBalanceByPartner,
  EReportLineMethod.OpeningCreditBalanceByPartner,
]);

/** The 17 methods a user may choose: the 18th is of the preloaded rows of B03 (QT-91 b). */
const CHOSEN_METHODS: readonly EReportLineMethod[] = Object.values(EReportLineMethod).filter(
  (method) => method !== CashFlowLine,
);

/** "Lấy số từng tài khoản chi tiết": each account below holds one object, so nothing nets out. */
const SUB_ACCOUNT_METHODS: ReadonlySet<EReportLineMethod> = new Set([
  DebitBalanceBySubAccount,
  CreditBalanceBySubAccount,
]);

/** QT-26 a: "Tài khoản lưỡng tính". */
export const isDualBalanceAccount = ({
  balanceNature,
}: Pick<TReportAccount, 'balanceNature'>): boolean => balanceNature === EBalanceNature.Both;

/** The methods an account may take, in the order of Bảng 4.5; every one before it is chosen. */
export const getReportLineMethods = (account: TReportAccount | null): EReportLineMethod[] => {
  if (account === null || !isDualBalanceAccount(account)) return [...CHOSEN_METHODS];
  return CHOSEN_METHODS.filter(
    (method) =>
      DUAL_BALANCE_METHODS.has(method) ||
      (account.balanceBySubAccount && SUB_ACCOUNT_METHODS.has(method)),
  );
};

/**
 * The second of the `mentions` of `REPORT_LINE_ACCOUNT_METHOD_NOT_ALLOWED`, when the account may
 * also be read per sub-account: 5b then offers it too.
 */
export const BY_SUB_ACCOUNT_MENTION = 'BY_SUB_ACCOUNT';

/** The terms an account may take; before it is chosen, "Không tách" alone. */
export const getReportTerms = (account: TReportAccount | null): EReportTerm[] => {
  const termSplit = account?.termSplit ?? EAccountTermSplit.None;
  if (termSplit === EAccountTermSplit.None) return [EReportTerm.None];
  return Object.values(EReportTerm).filter(
    (term) =>
      term !== EReportTerm.CashEquivalent ||
      termSplit === EAccountTermSplit.SplitWithCashEquivalent,
  );
};

export const isTurnoverMethod = (method: EReportLineMethod): boolean =>
  TURNOVER_METHODS.has(method);

/** Bảng 4.5 dòng 4: a contra account goes with a turnover, and not on B01. */
export const takesContraAccount = (
  template: EReportTemplate,
  method: EReportLineMethod | null,
): boolean => template !== EReportTemplate.B01 && method !== null && isTurnoverMethod(method);
