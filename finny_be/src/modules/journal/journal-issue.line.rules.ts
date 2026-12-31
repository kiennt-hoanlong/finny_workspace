import {
  EAccountPostingBlock,
  EEntrySide,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EManualEntryControl,
  IJournalEntryLineInput,
} from '@finny/shared';
import {
  findReferenceIssues,
  IReferenceIssueCheck,
  issueIf,
  severityOfChoice,
  TLineIssue,
} from './journal-issue.reference.rules';
import { findRequirementIssues } from './journal-issue.requirement.rules';
import type { IPostingAccount } from './ledger-catalog.service';

export interface ILineIssueCheck extends IReferenceIssueCheck {
  /** As it is saved: after `normalizeLine`, which empties what its account has no use for. */
  line: IJournalEntryLineInput;
  /** `undefined`: the company sees no such account. */
  account: IPostingAccount | undefined;
  documentDate: string | null;
  /** Made by hand and not a reversal: the level "Chặn" of an account holds (QT-68). */
  isManualBlockApplied: boolean;
  /** Its lines are those of the entry it turns around, with their due dates. */
  isReversal: boolean;
}

type TAmounts = Pick<IJournalEntryLineInput, 'debit' | 'credit'>;

/** QT-04, QT-05: whole dong on one side, the other side at 0. */
export const isLineAmountValid = ({ debit, credit }: TAmounts): boolean =>
  [debit, credit].every((amount) => Number.isSafeInteger(amount) && amount >= 0) &&
  debit > 0 !== credit > 0;

/** `null` when the amounts do not say: both sides, or none. */
export const sideOfLine = (line: TAmounts): EEntrySide | null => {
  if (!isLineAmountValid(line)) {
    return null;
  }
  return line.debit > 0 ? EEntrySide.Debit : EEntrySide.Credit;
};

/** QT-14b (UC 4.2 exception 4a) and QT-68 (exception 4d). */
const findAccountIssues = (check: ILineIssueCheck): TLineIssue[] => {
  const { account, isManualBlockApplied } = check;
  const place = { severity: severityOfChoice(check, 'accountId'), field: 'accountId' };
  const refuse = (accountCode: string | null, reason: EAccountPostingBlock): TLineIssue => ({
    ...place,
    code: EJournalIssueCode.LineAccountNotPostable,
    params: { accountCode, reason },
  });
  if (account === undefined) {
    // No reason of FIN-02 says "not of this company": to the company it is an account not in use.
    return [refuse(null, EAccountPostingBlock.Inactive)];
  }
  return [
    ...(account.block === null ? [] : [refuse(account.code, account.block)]),
    ...issueIf(isManualBlockApplied && account.manualControl === EManualEntryControl.Blocked, {
      ...place,
      code: EJournalIssueCode.LineAccountManualBlocked,
      params: { accountCode: account.code },
    }),
  ];
};

/**
 * UC 4.2 exception 9j. Days are `YYYY-MM-DD`, so they compare as text. A reversal is dated the day
 * it is posted, when the due date it takes over may well be past.
 */
const findDueDateIssues = ({ line, documentDate, isReversal }: ILineIssueCheck): TLineIssue[] =>
  issueIf(
    !isReversal && line.dueDate !== null && documentDate !== null && line.dueDate < documentDate,
    {
      code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
      severity: EJournalIssueSeverity.Error,
      field: 'dueDate',
    },
  );

/** Everything wrong with one line that does not depend on the currency of the entry. */
export const findLineIssues = (check: ILineIssueCheck): TLineIssue[] => {
  const { account } = check;
  return [
    // UC 4.2 exception 9e.
    ...issueIf(!isLineAmountValid(check.line), {
      code: EJournalIssueCode.LineAmountInvalid,
      severity: EJournalIssueSeverity.Error,
    }),
    ...findAccountIssues(check),
    // Without its account nothing says what the line must name; the account is refused already.
    ...(account === undefined ? [] : findRequirementIssues({ ...check, account })),
    ...findReferenceIssues(check),
    ...findDueDateIssues(check),
  ];
};
