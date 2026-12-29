import {
  EAccountPostingBlock,
  EEntrySide,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EManualEntryControl,
  FOREIGN_AMOUNT_MAX_DIGITS,
  FOREIGN_AMOUNT_PATTERN,
  IJournalEntryLineInput,
  JOURNAL_AMOUNT_MAX,
  JOURNAL_AMOUNT_MAX_DIGITS,
} from '@finny/shared';
import {
  findReferenceIssues,
  IReferenceIssueCheck,
  isKeptOnBooks,
  issueIf,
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
  /** Made by hand: the level "Chặn" of an account holds (QT-68). */
  isManualBlockApplied: boolean;
}

type TAmounts = Pick<IJournalEntryLineInput, 'debit' | 'credit'>;

/** QT-04, QT-05: whole dong on one side, the other side at 0. How long the number is, is asked apart. */
export const isLineAmountValid = ({ debit, credit }: TAmounts): boolean =>
  [debit, credit].every((amount) => Number.isInteger(amount) && amount >= 0) &&
  debit > 0 !== credit > 0;

/** `null` when the amounts do not say: both sides, or none. */
export const sideOfLine = (line: TAmounts): EEntrySide | null => {
  if (!isLineAmountValid(line)) {
    return null;
  }
  return line.debit > 0 ? EEntrySide.Debit : EEntrySide.Credit;
};

/** Bảng 4.2b rows 2, 3 and 10 (BA-Q-090): the digits an amount in dong and a foreign one take. */
const findAmountLengthIssues = ({ line }: ILineIssueCheck): TLineIssue[] => {
  const { Error: severity } = EJournalIssueSeverity;
  return [
    ...(['debit', 'credit'] as const).flatMap((field) =>
      issueIf(line[field] > JOURNAL_AMOUNT_MAX, {
        code: EJournalIssueCode.LineAmountTooLong,
        severity,
        field,
        params: { maxDigits: JOURNAL_AMOUNT_MAX_DIGITS },
      }),
    ),
    ...issueIf(line.foreignAmount !== null && !FOREIGN_AMOUNT_PATTERN.test(line.foreignAmount), {
      code: EJournalIssueCode.LineForeignAmountTooLong,
      severity,
      field: 'foreignAmount',
      params: { maxDigits: FOREIGN_AMOUNT_MAX_DIGITS },
    }),
  ];
};

/**
 * QT-14b (UC 4.2 exception 4a) and QT-68 (exception 4d). A line of a posted entry that keeps its
 * account is asked neither (UC 4.5, 4a).
 */
const findAccountIssues = (check: ILineIssueCheck): TLineIssue[] => {
  const { account, isManualBlockApplied } = check;
  if (isKeptOnBooks(check, 'accountId')) {
    return [];
  }
  const place = { severity: EJournalIssueSeverity.Error, field: 'accountId' };
  const refuse = (
    reason: EAccountPostingBlock,
    params: Record<'accountCode' | 'substituteCode', string | null>,
  ): TLineIssue => ({
    ...place,
    code: EJournalIssueCode.LineAccountNotPostable,
    params: { ...params, reason },
  });
  if (account === undefined) {
    // No reason of FIN-02 says "not of this company": to the company it is an account not in use.
    return [refuse(EAccountPostingBlock.Inactive, { accountCode: null, substituteCode: null })];
  }
  const { code: accountCode, block, substituteCode } = account;
  return [
    ...(block === null ? [] : [refuse(block, { accountCode, substituteCode })]),
    ...issueIf(isManualBlockApplied && account.manualControl === EManualEntryControl.Blocked, {
      ...place,
      code: EJournalIssueCode.LineAccountManualBlocked,
      params: { accountCode },
    }),
  ];
};

/** UC 4.2 exception 9j. Days are `YYYY-MM-DD`, so they compare as text. */
const findDueDateIssues = ({ line, documentDate }: ILineIssueCheck): TLineIssue[] =>
  issueIf(line.dueDate !== null && documentDate !== null && line.dueDate < documentDate, {
    code: EJournalIssueCode.LineDueDateBeforeDocumentDate,
    severity: EJournalIssueSeverity.Error,
    field: 'dueDate',
  });

/** Everything wrong with one line that does not depend on the currency of the entry. */
export const findLineIssues = (check: ILineIssueCheck): TLineIssue[] => {
  const { account } = check;
  return [
    // UC 4.2 exception 9e.
    ...issueIf(!isLineAmountValid(check.line), {
      code: EJournalIssueCode.LineAmountInvalid,
      severity: EJournalIssueSeverity.Error,
    }),
    ...findAmountLengthIssues(check),
    ...findAccountIssues(check),
    // Without its account nothing says what the line must name; the account is refused already.
    ...(account === undefined ? [] : findRequirementIssues({ ...check, account })),
    ...findReferenceIssues(check),
    ...findDueDateIssues(check),
  ];
};
