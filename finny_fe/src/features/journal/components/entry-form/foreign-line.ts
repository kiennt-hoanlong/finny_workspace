import { ACCOUNTING_CURRENCY, EEntrySide, EExchangeRateType } from '@finny/shared';

import { PAYABLE_PREFIX, RECEIVABLE_PREFIX } from './line-usage';

import type { IAccountView } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';

/**
 * QT-15 b: a line takes a foreign amount when the entry is in a foreign currency and its account
 * tracks one. The other lines of the entry are typed in dong.
 */
export const isForeignLine = (account: IAccountView | undefined, currencyCode: string): boolean =>
  currencyCode !== ACCOUNTING_CURRENCY && (account?.tracksForeignCurrency ?? false);

/** Decimals the product is cut to first: 1,15 × 10 is 11,5, not 11,4999… of binary floats. */
const PRODUCT_DIGITS = 6;

/** QT-15 i: foreign amount times the rate of the line, rounded half up to the dong. */
export const toDong = (foreignAmount: number | null, rate: number | null): number | null =>
  foreignAmount === null || rate === null
    ? null
    : Math.round(Number((foreignAmount * rate).toFixed(PRODUCT_DIGITS)));

/** The line with its dong worked out again, on the side it is on; the other side is empty. */
export const withDong = (line: TEntryLineFormValues): TEntryLineFormValues => {
  const dong = toDong(line.foreignAmount, line.lineExchangeRate);
  return line.side === EEntrySide.Credit
    ? { ...line, debit: null, credit: dong }
    : { ...line, debit: dong, credit: null };
};

/**
 * A line that becomes one in a foreign currency, or stops being one. It starts at the rate of the
 * entry, "Thực tế" (QT-15 c), on the side its amount was typed on. Leaving, it keeps its dong.
 */
export const toForeignState = (
  line: TEntryLineFormValues,
  isForeign: boolean,
  entryRate: number | null,
): TEntryLineFormValues => {
  if (isForeign === (line.rateType !== null)) return line;
  if (!isForeign) {
    return { ...line, rateType: null, foreignAmount: null, lineExchangeRate: null, side: null };
  }
  const isCredit = line.credit !== null && line.debit === null;
  return withDong({
    ...line,
    rateType: EExchangeRateType.Actual,
    lineExchangeRate: entryRate,
    side: isCredit ? EEntrySide.Credit : EEntrySide.Debit,
  });
};

/** QT-15 c: the lines at "Thực tế" follow a new rate of the entry; the others keep their own. */
export const followEntryRate = (
  line: TEntryLineFormValues,
  entryRate: number | null,
): TEntryLineFormValues =>
  line.rateType === EExchangeRateType.Actual
    ? withDong({ ...line, lineExchangeRate: entryRate })
    : line;

/**
 * QT-15 f: "Ghi sổ" is the rate of money going out, of a receivable collected and of a payable
 * paid: the credit of a cash account or of a receivable, the debit of a payable.
 */
export const canUseBookRate = (
  account: IAccountView | undefined,
  side: TEntryLineFormValues['side'],
): boolean => {
  if (!account) return false;
  if (side === EEntrySide.Credit) {
    return account.requiresCashSource || account.code.startsWith(RECEIVABLE_PREFIX);
  }
  return account.code.startsWith(PAYABLE_PREFIX);
};

/** The rate types a line offers, in the order of design 4.2: "Ghi sổ" only where QT-15 f allows. */
export const getRateTypes = (
  account: IAccountView | undefined,
  side: TEntryLineFormValues['side'],
): EExchangeRateType[] => [
  EExchangeRateType.Actual,
  ...(canUseBookRate(account, side) ? [EExchangeRateType.Book] : []),
  EExchangeRateType.Advance,
  EExchangeRateType.Contract,
];
