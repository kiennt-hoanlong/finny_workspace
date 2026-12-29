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
import { hasForeignAmount } from './journal-exchange-difference.rules';
import { issueIf, TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';

const { Error: ERROR } = EJournalIssueSeverity;

export interface ICurrencyIssueCheck {
  /** One currency for the whole entry ("Một loại tiền"). */
  entryCurrency: string;
  account: TAccountCurrencyFields;
  /** `isRevaluationEntry` of the whole entry: a foreign amount of 0 is right on its lines (QT-15 h). */
  isRevaluation: boolean;
  /** As it is saved: after `normalizeLine`. */
  line: Pick<IJournalEntryLineInput, 'debit' | 'credit' | 'foreignAmount' | 'rateType'>;
}

/** UC 4.2, 5d: money kept in a foreign currency moves in that currency. */
const findDongEntryIssues = ({ account }: ICurrencyIssueCheck): TLineIssue[] =>
  issueIf(isForeignCashAccount(account), {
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
  const { entryCurrency, account, isRevaluation, line } = check;
  if (entryCurrency === ACCOUNTING_CURRENCY) {
    return findDongEntryIssues(check);
  }
  const isInCurrency = hasForeignAmount(line.foreignAmount);
  if (!takesForeignAmount(account) || (isRevaluation && !isInCurrency)) {
    return [];
  }
  const { ForeignAmount, RateType } = EJournalLineDimension;
  return [
    ...issueIf(!isInCurrency, composeDimensionIssue(ForeignAmount, 'foreignAmount', account.code)),
    // UC 4.2, 5a: not even a draft is saved, its rate cannot be worked out.
    ...issueIf(isInCurrency && line.debit === 0 && line.credit === 0, {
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
