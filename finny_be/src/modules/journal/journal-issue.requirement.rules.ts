import {
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  IJournalEntryLineInput,
} from '@finny/shared';
import { issueIf, TLineIssue } from './journal-issue.reference.rules';
import type { ILineReferences, IPostingAccount } from './ledger-catalog.service';

export interface IRequirementIssueCheck {
  /** As it is saved: after `normalizeLine`, which empties what its account has no use for. */
  line: Pick<
    IJournalEntryLineInput,
    | 'accountId'
    | 'partnerId'
    | 'employeeId'
    | 'departmentId'
    | 'expenseItemId'
    | 'projectId'
    | 'fundSourceId'
  >;
  account: IPostingAccount;
  references: Pick<ILineReferences, 'expenseItems' | 'cashSources'>;
}

/**
 * QT-14a, QT-15: what the account asks of the line and the line does not say. A draft may still
 * lack it (UC 4.2 step 9) unless the caller says otherwise.
 */
export const composeDimensionIssue = (
  dimension: EJournalLineDimension,
  field: string,
  accountCode: string,
  severity: EJournalIssueSeverity = EJournalIssueSeverity.Warning,
): TLineIssue => ({
  code: EJournalIssueCode.LineDimensionRequired,
  severity,
  field,
  params: { dimension, accountCode },
});

/**
 * UC 4.2, 4f: a fund source is of one account (FIN-02 QT-59 f), and serves the accounts below it. No
 * draft is saved with one of another account, and an amendment asks it of every line (UC 4.5, 4a).
 * One that is not found is told as such by `findReferenceIssues`.
 */
const findFundSourceIssues = ({
  line,
  account,
  references,
}: IRequirementIssueCheck): TLineIssue[] => {
  const fundSource =
    line.fundSourceId === null ? undefined : references.cashSources.get(line.fundSourceId);
  if (fundSource === undefined) {
    return [];
  }
  const isOfAccount = [account.id, ...account.parentIds].includes(fundSource.accountId);
  return issueIf(!isOfAccount, {
    code: EJournalIssueCode.LineFundSourceOtherAccount,
    severity: EJournalIssueSeverity.Error,
    field: 'fundSourceId',
    params: { reference: fundSource.code, accountCode: account.code },
  });
};

const isProjectCost = ({ line, references }: IRequirementIssueCheck): boolean =>
  line.expenseItemId !== null &&
  references.expenseItems.get(line.expenseItemId)?.isProjectCost === true;

/**
 * QT-12, QT-13, QT-14a: what the account asks of the line. A draft may still lack them (UC 4.2
 * step 9), posting may not (UC 4.4 exceptions 6a to 6c); a fund source it names has to be of the
 * account at once. No flag of FIN-02 asks for a sub-item of a project, so `PROJECT_ITEM` is never
 * asked for.
 */
export const findRequirementIssues = (check: IRequirementIssueCheck): TLineIssue[] => {
  const { line, account } = check;
  const { code: accountCode } = account;
  const { Employee, Department, ExpenseItem, Project } = EJournalLineDimension;
  const required = (code: EJournalIssueCode, field: string): TLineIssue => ({
    code,
    severity: EJournalIssueSeverity.Warning,
    field,
    params: { accountCode },
  });
  return [
    // QT-12 a: the party is a partner or an employee.
    ...issueIf(
      account.tracksPartner && line.partnerId === null && line.employeeId === null,
      required(EJournalIssueCode.LinePartyRequired, 'partnerId'),
    ),
    ...issueIf(
      account.requiresCashSource && line.fundSourceId === null,
      required(EJournalIssueCode.LineFundSourceRequired, 'fundSourceId'),
    ),
    ...findFundSourceIssues(check),
    ...issueIf(
      account.requiresEmployee && line.employeeId === null,
      composeDimensionIssue(Employee, 'employeeId', accountCode),
    ),
    ...issueIf(
      account.requiresDepartment && line.departmentId === null,
      composeDimensionIssue(Department, 'departmentId', accountCode),
    ),
    ...issueIf(
      account.requiresExpenseItem && line.expenseItemId === null,
      composeDimensionIssue(ExpenseItem, 'expenseItemId', accountCode),
    ),
    // "Chi phí cho dự án" is only for a project (FIN-02 QT-40 b), whatever the account asks.
    ...issueIf(
      (account.requiresProject || isProjectCost(check)) && line.projectId === null,
      composeDimensionIssue(Project, 'projectId', accountCode),
    ),
  ];
};
