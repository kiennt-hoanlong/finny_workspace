import { ACCOUNTING_CURRENCY, EExchangeRateType, IJournalEntryLineInput } from '@finny/shared';
import { Prisma } from '@prisma/client';

/**
 * What FIN-02 and the entry say about a line: which of its fields have a meaning. The other fields
 * are emptied before the line is saved.
 */
export interface IJournalLineContext {
  /** The currency of the entry: one for all its lines (QT-15 a). */
  entryCurrency: string;
  accountCode: string;
  /** The account follows the foreign currency, such as 1122 (QT-15 b). */
  tracksForeignCurrency: boolean;
  /** The account asks for a fund source, such as 111 and 112 (QT-13). */
  tracksFundSource: boolean;
  /** The currency of the fund source of the line, when it has one. */
  fundSourceCurrency: string | null;
  /** The expense item of the line is "Chi phí cho dự án" (QT-14a e). */
  isProjectCost: boolean;
}

export type TNormalizableLine = Omit<IJournalEntryLineInput, 'id'>;

/** Bảng 4.2b row 16: the accounts whose lines have a due date, with every account under them. */
const DUE_DATE_ACCOUNTS: readonly string[] = ['131', '331', '1388', '244', '3388'];

const hasDueDate = (accountCode: string): boolean =>
  DUE_DATE_ACCOUNTS.some((prefix) => accountCode.startsWith(prefix));

const blankToNull = (text: string | null): string | null => (text?.trim() ? text.trim() : null);

/** A foreign amount at the rate of its line, rounded to the dong, half up (QT-15 i). */
export const toDong = (foreignAmount: string, rate: string): number =>
  new Prisma.Decimal(foreignAmount)
    .mul(rate)
    .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();

type TProjectFields = Pick<TNormalizableLine, 'projectId' | 'projectItemId'>;

const normalizeProject = (
  { projectId, projectItemId }: TNormalizableLine,
  { isProjectCost }: IJournalLineContext,
): TProjectFields => {
  const project = isProjectCost ? projectId : null;
  return { projectId: project, projectItemId: project === null ? null : projectItemId };
};

const normalizeFundSource = (
  { fundSourceId }: TNormalizableLine,
  { tracksFundSource, fundSourceCurrency, entryCurrency }: IJournalLineContext,
): string | null => {
  const isUsable =
    fundSourceCurrency === ACCOUNTING_CURRENCY || fundSourceCurrency === entryCurrency;
  return tracksFundSource && isUsable ? fundSourceId : null;
};

type TCurrencyFields = Pick<
  TNormalizableLine,
  | 'foreignAmount'
  | 'lineExchangeRate'
  | 'rateType'
  | 'rateBankId'
  | 'exchangeRateId'
  | 'rateOverrideReason'
>;

const NO_CURRENCY: TCurrencyFields = {
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
  rateBankId: null,
  exchangeRateId: null,
  rateOverrideReason: null,
};

/**
 * A line of an account that does not follow the currency, such as revenue, has its dong typed, but
 * still says which kind of rate they come from (QT-15 g, j).
 */
const normalizeCurrency = (
  line: TNormalizableLine,
  { entryCurrency, tracksForeignCurrency }: IJournalLineContext,
): TCurrencyFields => {
  if (entryCurrency === ACCOUNTING_CURRENCY) return NO_CURRENCY;
  const { lineExchangeRate, rateType, rateBankId, exchangeRateId, rateOverrideReason } = line;
  return {
    foreignAmount: tracksForeignCurrency ? line.foreignAmount : null,
    lineExchangeRate,
    rateType,
    rateBankId,
    exchangeRateId,
    rateOverrideReason:
      rateType === EExchangeRateType.Book ? blankToNull(rateOverrideReason) : null,
  };
};

/**
 * The dong of a line with a foreign amount are worked out here, never taken from the form
 * (QT-15 i). A foreign amount of 0 is a revaluation: only its dong count (QT-15 h).
 */
const normalizeAmounts = (
  { debit, credit }: TNormalizableLine,
  { foreignAmount, lineExchangeRate }: TCurrencyFields,
): Pick<TNormalizableLine, 'debit' | 'credit'> => {
  if (foreignAmount === null || lineExchangeRate === null || Number(foreignAmount) === 0) {
    return { debit, credit };
  }
  const dong = toDong(foreignAmount, lineExchangeRate);
  return { debit: debit > 0 ? dong : 0, credit: credit > 0 ? dong : 0 };
};

/**
 * A line as it is saved (UC 4.2 step 5): the fields its account has no use for are emptied, and its
 * dong follow its foreign amount. Who the line is about (partner, employee, department, expense
 * item) is kept on any account: an account may ask for them, none forbids them.
 */
export const normalizeLine = <TLine extends TNormalizableLine>(
  line: TLine,
  context: IJournalLineContext,
): TLine => {
  const currency = normalizeCurrency(line, context);
  return {
    ...line,
    ...currency,
    // With both sides filled the line is wrong, and stays so for the check to say it.
    ...(line.debit > 0 && line.credit > 0 ? {} : normalizeAmounts(line, currency)),
    ...normalizeProject(line, context),
    fundSourceId: normalizeFundSource(line, context),
    dueDate: hasDueDate(context.accountCode) ? line.dueDate : null,
    description: blankToNull(line.description),
  };
};
