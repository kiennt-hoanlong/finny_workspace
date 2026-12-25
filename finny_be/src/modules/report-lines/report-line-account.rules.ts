import {
  BY_SUB_ACCOUNT_MENTION,
  EAccountTermSplit,
  EApiErrorCode,
  EReportLineMethod,
  EReportTemplate,
  EReportTerm,
  getReportLineMethods,
  getReportTerms,
  IReportLineAccountInput,
  isDualBalanceAccount,
  isTurnoverMethod,
  REPORT_LINE_ACCOUNT_REQUIRED_FIELDS,
  TReportAccount,
} from '@finny/shared';

/** A refused change of the accounts of a report line, with what its message names. */
export interface IReportLineConflict {
  code: EApiErrorCode;
  mentions: string[];
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): IReportLineConflict => ({
  code,
  mentions,
});

export interface ILineFacts {
  template: EReportTemplate;
  isTotal: boolean;
}

/** QT-24 a, QT-91 e: a total line has its formula, a line of B03 its one preloaded row. */
export const isLineAssignable = ({ template, isTotal }: ILineFacts): boolean =>
  !isTotal && template !== EReportTemplate.B03;

/** QT-93 h: the rows of a line that is not assignable are neither added, edited nor deleted. */
export const findLineConflict = (line: ILineFacts): IReportLineConflict | null =>
  isLineAssignable(line) ? null : conflict(EApiErrorCode.ReportLineLocked);

/** 5c: every empty required field, the first of which the message is about. */
export const findMissingFields = (input: IReportLineAccountInput): IReportLineConflict | null => {
  const missing = REPORT_LINE_ACCOUNT_REQUIRED_FIELDS.filter((field) => input[field] === null);
  return missing.length > 0
    ? conflict(EApiErrorCode.ReportLineAccountFieldRequired, missing)
    : null;
};

export interface IAccountFacts extends TReportAccount {
  code: string;
  /** The company whose own account it is; `null`: shared by the group. */
  companyName: string | null;
  isActive: boolean;
  /** The row has it already in this field: an account stopped since stays (issue #69 dòng 18). */
  isKept: boolean;
}

export interface ISaveFacts {
  template: EReportTemplate;
  account: IAccountFacts;
  method: EReportLineMethod;
  contraAccount: IAccountFacts | null;
  term: EReportTerm;
  /** Another row of the line has the same account, method, contra account and term (QT-25). */
  isTaken: boolean;
}

/** QT-04, then QT-02 b, on either account of the row; the field tells the form which one. */
const findAccountConflict = (
  account: IAccountFacts,
  field: 'accountId' | 'contraAccountId',
): IReportLineConflict | null => {
  if (account.companyName !== null) {
    return conflict(EApiErrorCode.ReportLineAccountPrivate, [
      account.code,
      account.companyName,
      field,
    ]);
  }
  return account.isActive || account.isKept
    ? null
    : conflict(EApiErrorCode.ReportLineAccountInactive, [account.code, field]);
};

/** 5b, 5d, then the term (5e). */
const findChoiceConflict = ({
  account,
  method,
  contraAccount,
  term,
}: ISaveFacts): IReportLineConflict | null => {
  if (isDualBalanceAccount(account) && !getReportLineMethods(account).includes(method)) {
    return conflict(EApiErrorCode.ReportLineAccountMethodNotAllowed, [
      account.code,
      ...(account.balanceBySubAccount ? [BY_SUB_ACCOUNT_MENTION] : []),
    ]);
  }
  if (contraAccount && !isTurnoverMethod(method)) {
    return conflict(EApiErrorCode.ReportLineAccountContraNotTurnover);
  }
  if (getReportTerms(account).includes(term)) return null;
  // An account split by term takes every one but "Tương đương tiền".
  return conflict(
    account.termSplit === EAccountTermSplit.None
      ? EApiErrorCode.ReportLineAccountTermNotAllowed
      : EApiErrorCode.ReportLineAccountCashEquivalent,
    [account.code],
  );
};

/** 4.5 bước 5 in the order of the diagram: 5a, 5b, 5d, the term, then what only a direct call sends. */
export const findSaveConflict = (facts: ISaveFacts): IReportLineConflict | null => {
  const { template, account, method, contraAccount, isTaken } = facts;
  if (isTaken) return conflict(EApiErrorCode.ReportLineAccountTaken);
  const refused =
    findChoiceConflict(facts) ??
    findAccountConflict(account, 'accountId') ??
    (contraAccount && findAccountConflict(contraAccount, 'contraAccountId'));
  if (refused) return refused;
  if (contraAccount && template === EReportTemplate.B01) {
    return conflict(EApiErrorCode.ReportLineAccountContraOnB01);
  }
  return method === EReportLineMethod.CashFlowLine
    ? conflict(EApiErrorCode.ReportLineAccountCashFlowMethod)
    : null;
};

/** 6a (QT-24 c). */
export const findDeleteConflict = ({
  isSeeded,
}: {
  isSeeded: boolean;
}): IReportLineConflict | null =>
  isSeeded ? conflict(EApiErrorCode.ReportLineAccountSeeded) : null;
