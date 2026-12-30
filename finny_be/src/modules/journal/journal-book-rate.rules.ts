import {
  computeBookDong,
  EExchangeRateType,
  EJournalEntryKind,
  IBookRate,
  IJournalEntryLineInput,
  isForeignCashAccount,
  isOverForeignBalance,
  TAccountCurrencyFields,
} from '@finny/shared';
import { Prisma } from '@prisma/client';

/** Rates and foreign amounts with the decimals of their columns. */
const RATE_DECIMALS = 6;
const FOREIGN_DECIMALS = 2;

/** The lines of one fund source in the books up to a day, added up side by side. */
export interface IFundSourceTotals {
  debit: Prisma.Decimal;
  credit: Prisma.Decimal;
  foreignDebit: Prisma.Decimal;
  foreignCredit: Prisma.Decimal;
}

/**
 * UC 4.2 step 5: the book rate of a fund source is its balance in dong over its balance in the
 * foreign currency, the moving weighted average FIN-02 starts with: every outflow leaves at the rate
 * of the moment, so only an inflow moves it. "Vietcombank USD còn 2.000 USD, số dư đồng 50.800.000,
 * nên tỷ giá ghi sổ là 25.400". No rate without money left on both sides to take it from.
 */
export const composeBookRate = ({
  debit,
  credit,
  foreignDebit,
  foreignCredit,
}: IFundSourceTotals): IBookRate => {
  const balance = debit.minus(credit);
  const foreignBalance = foreignDebit.minus(foreignCredit);
  return {
    rate:
      foreignBalance.greaterThan(0) && balance.greaterThan(0)
        ? balance.dividedBy(foreignBalance).toFixed(RATE_DECIMALS)
        : null,
    foreignBalance: foreignBalance.toFixed(FOREIGN_DECIMALS),
    balance: balance.toNumber(),
  };
};

/**
 * The line pays money out of a foreign cash account at "Ghi sổ": its dong are filled in at the book
 * rate of its fund source (UC 4.2, field 11).
 */
export const isPaidAtBookRate = (
  {
    credit,
    foreignAmount,
    rateType,
  }: Pick<IJournalEntryLineInput, 'credit' | 'foreignAmount' | 'rateType'>,
  account: TAccountCurrencyFields | undefined,
): boolean =>
  account !== undefined &&
  isForeignCashAccount(account) &&
  credit > 0 &&
  rateType === EExchangeRateType.Book &&
  Number(foreignAmount) > 0;

/** The rate the dong of a line are filled in at: none when the source holds less than it pays (5e). */
export const pickBookRate = (
  { foreignAmount }: Pick<IJournalEntryLineInput, 'foreignAmount'>,
  bookRate: IBookRate | undefined,
): string | null =>
  bookRate === undefined || foreignAmount === null || isOverForeignBalance(foreignAmount, bookRate)
    ? null
    : bookRate.rate;

/** What the dong of a line are filled in from, and the dong. */
type TFilledLine = Pick<
  IJournalEntryLineInput,
  'accountId' | 'credit' | 'foreignAmount' | 'rateType' | 'fundSourceId'
>;

type TSavedLine = TFilledLine & { suggestedBookRate: string | null };

/** The book rates an entry was saved with, by line id, and the day they are of. */
export interface ISavedBookRates {
  postingDate: string;
  lines: ReadonlyMap<string, TSavedLine>;
}

/**
 * The line as it was saved, when nothing its dong come from has changed: they are not filled in
 * again (UC 4.2, field 11), so it keeps its book rate even if the books have moved since.
 */
export const findUntouchedLine = (
  line: TFilledLine & { id?: string },
  postingDate: string,
  saved: ISavedBookRates | undefined,
): TSavedLine | undefined => {
  const before = line.id === undefined ? undefined : saved?.lines.get(line.id);
  const isUntouched =
    before !== undefined &&
    saved?.postingDate === postingDate &&
    before.accountId === line.accountId &&
    before.credit === line.credit &&
    before.rateType === line.rateType &&
    before.fundSourceId === line.fundSourceId &&
    new Prisma.Decimal(before.foreignAmount ?? 0).equals(line.foreignAmount ?? 0);
  return isUntouched ? before : undefined;
};

/** A line whose dong are not the ones the system filled in, as the log keeps it. */
export interface IBookRateOverride {
  lineNo: number;
  suggestedBookRate: string;
  suggestedAmount: number;
  lineExchangeRate: string | null;
  amount: number;
}

interface ISuggestedLine extends Pick<IJournalEntryLineInput, 'credit' | 'foreignAmount'> {
  lineNo: number;
  suggestedBookRate: string | null;
  lineExchangeRate: string | null;
}

/**
 * FIN-21, "Báo cáo ngoại lệ hằng tháng": the lines at "Ghi sổ" with other dong than the system
 * filled in. `null` when there is none, and for a reversal: its dong are those of its original,
 * which nobody typed.
 */
export const findBookRateOverrides = ({
  kind,
  lines,
}: {
  kind: EJournalEntryKind;
  lines: readonly ISuggestedLine[];
}): IBookRateOverride[] | null => {
  if (kind === EJournalEntryKind.Reversal) return null;
  const overrides = lines.flatMap(
    ({ lineNo, credit, foreignAmount, suggestedBookRate, lineExchangeRate }) => {
      if (suggestedBookRate === null || foreignAmount === null) return [];
      const suggestedAmount = computeBookDong(foreignAmount, suggestedBookRate);
      return suggestedAmount === credit
        ? []
        : [{ lineNo, suggestedBookRate, suggestedAmount, lineExchangeRate, amount: credit }];
    },
  );
  return overrides.length === 0 ? null : overrides;
};
