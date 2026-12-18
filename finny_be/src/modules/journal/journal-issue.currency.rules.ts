import {
  ACCOUNTING_CURRENCY,
  EEntrySide,
  EExchangeRateType,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalLineDimension,
  IJournalLineCurrencyInput,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { TLineIssue } from './journal-issue.reference.rules';
import { composeDimensionIssue } from './journal-issue.requirement.rules';
import type { IPostingAccount } from './ledger-catalog.service';

const { Error: ERROR } = EJournalIssueSeverity;

/** The foreign-currency part of a line, with the book rate the server suggests for it. */
export interface ICurrencyLine extends IJournalLineCurrencyInput {
  /**
   * The book rate of the fund source on the posting date (UC 4.2 step 5). Left out until the server
   * works one out: the rate typed is then compared with nothing (ruling of 18/12).
   */
  suggestedBookRate?: string | null;
}

export interface ICurrencyIssueCheck {
  /** One currency for the whole entry (QT-15 a). */
  entryCurrency: string;
  /** `null` when the amounts of the line do not say. */
  side: EEntrySide | null;
  account: Pick<IPostingAccount, 'code' | 'tracksForeignCurrency'>;
  /** The accounts of the other side of the line, each once (QT-16). */
  contraAccountCodes: readonly string[];
  line: ICurrencyLine;
}

/** QT-15 h: what the year-end revaluation of the foreign-currency items is posted against. */
const REVALUATION_ACCOUNT = '4131';

/**
 * The first digit of an account of Circular 99 is its class, and an account a company adds starts
 * with the code of the one above it (FIN-02 QT-05 d), so it keeps the digit. `IPostingAccount`
 * carries no account type to read instead.
 */
const ASSET_CLASSES: readonly string[] = ['1', '2'];
const LIABILITY_CLASS = '3';
const INCOME_AND_EXPENSE_CLASSES: readonly string[] = ['5', '6', '7', '8'];

const classOf = (accountCode: string): string => accountCode.charAt(0);

const DECIMAL_PATTERN = /^\d+(\.\d+)?$/;

/** What was typed, as a number; `null` for an empty box and for what is no plain decimal. */
const toDecimal = (text: string | null | undefined): Prisma.Decimal | null =>
  typeof text === 'string' && DECIMAL_PATTERN.test(text) ? new Prisma.Decimal(text) : null;

const isBlank = (text: string | null): boolean => text === null || text.trim() === '';

const isRevaluationAccount = (accountCode: string): boolean =>
  accountCode.startsWith(REVALUATION_ACCOUNT);

/**
 * QT-15 h: a line with a foreign amount of 0 against 4131 only moves the dong of a foreign-currency
 * balance. Against any other account a 0 is a foreign amount left out.
 */
const isRevaluationLine = ({ account, contraAccountCodes, line }: ICurrencyIssueCheck): boolean =>
  account.tracksForeignCurrency &&
  toDecimal(line.foreignAmount)?.isZero() === true &&
  contraAccountCodes.length > 0 &&
  contraAccountCodes.every(isRevaluationAccount);

/** QT-15 b: a line of an account that follows the foreign currency says how much, and at what rate. */
const findConversionIssues = ({ account, line }: ICurrencyIssueCheck): TLineIssue[] => {
  const { ForeignAmount, LineRate } = EJournalLineDimension;
  const foreignAmount = toDecimal(line.foreignAmount);
  const rate = toDecimal(line.lineExchangeRate);
  return [
    ...(foreignAmount === null || foreignAmount.isZero()
      ? [composeDimensionIssue(ForeignAmount, 'foreignAmount', account.code)]
      : []),
    // Without a rate the dong of the line cannot be worked out (QT-15 i): not even a draft (M-06).
    ...(rate === null || rate.isZero()
      ? [composeDimensionIssue(LineRate, 'lineExchangeRate', account.code, ERROR)]
      : []),
  ];
};

/**
 * QT-15 f: the side a foreign-currency balance goes down on, which is where its book rate is used:
 * the credit of cash and receivables, the debit of payables. `null`: the account has no such balance.
 */
const settlingSideOf = ({
  code,
  tracksForeignCurrency,
}: ICurrencyIssueCheck['account']): EEntrySide | null => {
  if (!tracksForeignCurrency) {
    return null;
  }
  if (ASSET_CLASSES.includes(classOf(code))) {
    return EEntrySide.Credit;
  }
  return classOf(code) === LIABILITY_CLASS ? EEntrySide.Debit : null;
};

/** QT-15 j. The actual rate and a contract rate go on any line. */
const isRateTypeAllowed = (
  rateType: EExchangeRateType,
  { account, side }: ICurrencyIssueCheck,
): boolean => {
  if (rateType === EExchangeRateType.Book) {
    const settlingSide = settlingSideOf(account);
    // A line without a side is wrong already (QT-04): only its account is judged here.
    return settlingSide !== null && (side === null || side === settlingSide);
  }
  if (rateType === EExchangeRateType.Advance) {
    // QT-15 g: revenue, expenses, and the assets that are not themselves kept in the currency.
    const accountClass = classOf(account.code);
    return (
      INCOME_AND_EXPENSE_CLASSES.includes(accountClass) ||
      (ASSET_CLASSES.includes(accountClass) && !account.tracksForeignCurrency)
    );
  }
  return true;
};

/**
 * QT-15 d: every line of a foreign-currency entry says which kind of rate its dong come from, and
 * QT-15 j: on a side that kind is for (UC 4.2 exception 9i).
 */
const findRateTypeIssues = (check: ICurrencyIssueCheck, isDongOnly: boolean): TLineIssue[] => {
  const { rateType } = check.line;
  if (rateType === null) {
    return isDongOnly
      ? []
      : [composeDimensionIssue(EJournalLineDimension.RateType, 'rateType', check.account.code)];
  }
  if (isRateTypeAllowed(rateType, check)) {
    return [];
  }
  return [
    {
      code: EJournalIssueCode.LineRateTypeWrongSide,
      severity: ERROR,
      field: 'rateType',
      params: { rateType },
    },
  ];
};

/** UC 4.2 step 5: a book rate other than the one suggested needs a reason. */
const findBookRateIssues = ({ line }: ICurrencyIssueCheck): TLineIssue[] => {
  const suggested = toDecimal(line.suggestedBookRate);
  const typed = toDecimal(line.lineExchangeRate);
  const isOverridden =
    line.rateType === EExchangeRateType.Book &&
    suggested !== null &&
    typed !== null &&
    !typed.equals(suggested);
  return isOverridden && isBlank(line.rateOverrideReason)
    ? [
        {
          code: EJournalIssueCode.BookRateReasonRequired,
          severity: ERROR,
          field: 'rateOverrideReason',
        },
      ]
    : [];
};

/**
 * What is wrong with the foreign-currency part of one line (QT-15). The rate is typed from the
 * voucher and nothing is looked up, so no rate can be "missing from the catalogue" here.
 */
export const findCurrencyIssues = (check: ICurrencyIssueCheck): TLineIssue[] => {
  // In an entry in dong every line is in dong, whatever its account follows.
  if (check.entryCurrency === ACCOUNTING_CURRENCY) {
    return [];
  }
  const isRevaluation = isRevaluationLine(check);
  // The two sides of a revaluation are dong and nothing else: no rate converts them.
  const isDongOnly = isRevaluation || isRevaluationAccount(check.account.code);
  return [
    ...(check.account.tracksForeignCurrency && !isRevaluation ? findConversionIssues(check) : []),
    ...findRateTypeIssues(check, isDongOnly),
    ...findBookRateIssues(check),
  ];
};
