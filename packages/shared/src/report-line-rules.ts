import { EReportLineMethod, EReportTemplate, EReportTerm } from './report-line';

/**
 * Which "Cách lấy số" and "Kỳ hạn" an account may take (FIN-02 QT-26, Bảng 4.5 dòng 6, as the BA
 * settled them in issue #73). The one place these rules are written: the backend refuses by them,
 * the form offers by them, and a test checks the preloaded rows by them.
 */

const {
  DebitTurnover,
  CreditTurnover,
  DebitTurnoverExclClosing,
  CreditTurnoverExclClosing,
  DebitBalanceBySubAccount,
  CreditBalanceBySubAccount,
  CashFlowLine,
} = EReportLineMethod;

/** QT-26 a: these numbers alone, not the accounts under them (3387) nor those added later. */
const DUAL_BALANCE_ACCOUNTS: ReadonlySet<string> = new Set([
  '131',
  '331',
  '138',
  '338',
  '333',
  '334',
  '141',
]);

/** Each account under 333 is one tax, so its own balance per sub-account nets nothing out. */
const TAX_ACCOUNT = '333';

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

export const isDualBalanceAccount = (accountCode: string): boolean =>
  DUAL_BALANCE_ACCOUNTS.has(accountCode);

/** The methods an account may take, in the order of Bảng 4.5; every one before it is chosen. */
export const getReportLineMethods = (accountCode: string | null): EReportLineMethod[] => {
  if (accountCode === null || !isDualBalanceAccount(accountCode)) return [...CHOSEN_METHODS];
  return CHOSEN_METHODS.filter(
    (method) =>
      DUAL_BALANCE_METHODS.has(method) ||
      (accountCode === TAX_ACCOUNT &&
        (method === DebitBalanceBySubAccount || method === CreditBalanceBySubAccount)),
  );
};

/** Bảng 4.5 dòng 6: the accounts split by term, with every account under them. */
const TERM_ACCOUNTS: ReadonlySet<string> = new Set([
  '131',
  '1281',
  '1283',
  '1388',
  '242',
  '244',
  '331',
  '3387',
  '3388',
  '341',
  '344',
]);

/** "Tương đương tiền" is a term of this account and of those under it only. */
export const CASH_EQUIVALENT_ACCOUNT = '1281';

/**
 * The terms an account may take. `accountChain` holds its number, then the number of each account
 * above it, since a child follows its parent.
 */
export const getReportTerms = (accountChain: readonly string[]): EReportTerm[] => {
  if (!accountChain.some((code) => TERM_ACCOUNTS.has(code))) return [EReportTerm.None];
  return Object.values(EReportTerm).filter(
    (term) => term !== EReportTerm.CashEquivalent || accountChain.includes(CASH_EQUIVALENT_ACCOUNT),
  );
};

export const isTurnoverMethod = (method: EReportLineMethod): boolean =>
  TURNOVER_METHODS.has(method);

/** Bảng 4.5 dòng 4: a contra account goes with a turnover, and not on B01. */
export const takesContraAccount = (
  template: EReportTemplate,
  method: EReportLineMethod | null,
): boolean => template !== EReportTemplate.B01 && method !== null && isTurnoverMethod(method);
