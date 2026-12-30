import { ACCOUNTING_CURRENCY, computeLineRate, IJournalEntryLineInput } from '@finny/shared';

/**
 * What FIN-02 and the entry say about a line: which of its fields have a meaning. The other fields
 * are emptied before the line is saved.
 */
export interface IJournalLineContext {
  /** The currency of the entry: one for all its lines (QT-15 a). */
  entryCurrency: string;
  accountCode: string;
  /** The account follows the foreign currency, such as 1122 and 331. */
  tracksForeignCurrency: boolean;
  /** The account asks for a fund source, such as 111 and 112 (QT-13). */
  tracksFundSource: boolean;
  /** The currency of the fund source of the line, when it has one. */
  fundSourceCurrency: string | null;
  /** The expense item of the line is "Chi phí cho dự án" (QT-14a e). */
  isProjectCost: boolean;
}

export type TNormalizableLine = Omit<IJournalEntryLineInput, 'id'>;

/** The rate of a line, which nobody types: its dong over its foreign amount. */
export interface ILineRate {
  lineExchangeRate: string | null;
}

/** Bảng 4.2b row 16: the accounts whose lines have a due date, with every account under them. */
const DUE_DATE_ACCOUNTS: readonly string[] = ['131', '331', '1388', '244', '3388'];

export const hasDueDate = (accountCode: string): boolean =>
  DUE_DATE_ACCOUNTS.some((prefix) => accountCode.startsWith(prefix));

const blankToNull = (text: string | null): string | null => (text?.trim() ? text.trim() : null);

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

type TCurrencyFields = Pick<TNormalizableLine, 'foreignAmount' | 'rateType'> & ILineRate;

type TCurrencyContext = Pick<IJournalLineContext, 'entryCurrency' | 'tracksForeignCurrency'>;

const NO_CURRENCY: TCurrencyFields = {
  foreignAmount: null,
  lineExchangeRate: null,
  rateType: null,
};

/**
 * "Loại tiền và tỷ giá của dòng ngoại tệ": only a line of an account that follows the currency has a
 * foreign amount, a kind of rate and a rate. A foreign amount left out counts as 0 ("Ô nguyên tệ để
 * trống"). One of the two sides is 0, or the line is refused: their sum is its dong.
 */
export const normalizeCurrency = (
  {
    foreignAmount,
    rateType,
    debit,
    credit,
  }: Pick<TNormalizableLine, 'foreignAmount' | 'rateType' | 'debit' | 'credit'>,
  { entryCurrency, tracksForeignCurrency }: TCurrencyContext,
): TCurrencyFields =>
  entryCurrency === ACCOUNTING_CURRENCY || !tracksForeignCurrency
    ? NO_CURRENCY
    : {
        foreignAmount: foreignAmount ?? '0',
        lineExchangeRate: computeLineRate(foreignAmount, debit + credit),
        rateType,
      };

/**
 * A line as it is saved (UC 4.2 step 5): the fields its account has no use for are emptied, and its
 * rate follows its two amounts. The dong are kept as typed: no odd dong is moved to another line.
 * Who the line is about (partner, employee, department, expense item) is kept on any account: an
 * account may ask for them, none forbids them.
 */
export const normalizeLine = <TLine extends TNormalizableLine>(
  line: TLine,
  context: IJournalLineContext,
): TLine & ILineRate => ({
  ...line,
  ...normalizeCurrency(line, context),
  ...normalizeProject(line, context),
  fundSourceId: normalizeFundSource(line, context),
  dueDate: hasDueDate(context.accountCode) ? line.dueDate : null,
  description: blankToNull(line.description),
});
