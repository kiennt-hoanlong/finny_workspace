import {
  ACCOUNTING_CURRENCY,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  IJournalEntryLineInput,
  isForeignCashAccount,
  TAccountCurrencyFields,
  takesForeignAmount,
} from '@finny/shared';
import { issueIf, TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';

const { Error: ERROR } = EJournalIssueSeverity;

export interface ICurrencyIssueCheck {
  /** One currency for the whole entry ("Một loại tiền"). */
  entryCurrency: string;
  account: TAccountCurrencyFields;
  /** The accounts of the other side of the line, each once (QT-16). */
  contraAccountCodes: readonly string[];
  /** A reversal turns an entry around as it was saved, whatever is asked of a line since. */
  isReversal: boolean;
  /** As it is saved: after `normalizeLine`. */
  line: Pick<IJournalEntryLineInput, 'debit' | 'credit' | 'foreignAmount' | 'rateType'>;
}

/** What the year-end revaluation of the foreign-currency items is posted against. */
const REVALUATION_ACCOUNT = '4131';

const hasForeignAmount = ({ line }: ICurrencyIssueCheck): boolean => Number(line.foreignAmount) > 0;

/**
 * A line with a foreign amount of 0 against 4131 only moves the dong of a foreign-currency balance.
 * Against any other account a 0 is a foreign amount left out.
 */
const isRevaluationLine = (check: ICurrencyIssueCheck): boolean =>
  !hasForeignAmount(check) &&
  check.contraAccountCodes.length > 0 &&
  check.contraAccountCodes.every((code) => code.startsWith(REVALUATION_ACCOUNT));

/** UC 4.2, 5d: money kept in a foreign currency moves in that currency. */
const findDongEntryIssues = ({ account, isReversal }: ICurrencyIssueCheck): TLineIssue[] =>
  issueIf(isForeignCashAccount(account) && !isReversal, {
    code: EJournalIssueCode.LineForeignCashInDong,
    severity: ERROR,
    field: 'accountId',
    params: { accountCode: account.code },
  });

/**
 * What is wrong with the foreign-currency part of one line ("Ngoại tệ và tỷ giá"). Its rate is
 * worked out of its two amounts, so only the amounts are asked for. The kind of rate is never
 * refused by the side of the line.
 */
export const findCurrencyIssues = (check: ICurrencyIssueCheck): TLineIssue[] => {
  const { entryCurrency, account, line } = check;
  if (entryCurrency === ACCOUNTING_CURRENCY) {
    return findDongEntryIssues(check);
  }
  if (!takesForeignAmount(account) || isRevaluationLine(check)) {
    return [];
  }
  const { ForeignAmount, RateType } = EJournalLineDimension;
  return [
    ...issueIf(
      !hasForeignAmount(check),
      composeDimensionIssue(ForeignAmount, 'foreignAmount', account.code),
    ),
    // UC 4.2, 5a: not even a draft is saved, its rate cannot be worked out.
    ...issueIf(hasForeignAmount(check) && line.debit === 0 && line.credit === 0, {
      code: EJournalIssueCode.LineDongMissing,
      severity: ERROR,
      params: {
        accountCode: account.code,
        foreignAmount: line.foreignAmount,
        currencyCode: entryCurrency,
      },
    }),
    ...issueIf(line.rateType === null, composeDimensionIssue(RateType, 'rateType', account.code)),
  ];
};
