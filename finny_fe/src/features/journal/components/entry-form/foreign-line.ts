import {
  ACCOUNTING_CURRENCY,
  computeBookDong,
  computeLineRate,
  EAccountType,
  EEntrySide,
  EExchangeRateType,
  FOREIGN_AMOUNT_DECIMALS,
  isForeignCashAccount,
  isOverForeignBalance,
  takesForeignAmount,
} from '@finny/shared';

import { sumBy } from '@mindra-ui';

import { EMPTY_ENTRY_LINE } from '../../form-schemas';

import type { IAccountView, IBookRate } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';

/** A foreign amount as the server takes it: every digit written out, no exponent however long. */
export const toForeignText = (amount: number): string =>
  amount.toLocaleString('en-US', {
    maximumFractionDigits: FOREIGN_AMOUNT_DECIMALS,
    useGrouping: false,
  });

/** "Tỷ giá của dòng = số tiền Việt ÷ số nguyên tệ": shown, never typed. `null` without the two. */
export const getLineRate = ({
  foreignAmount,
  debit,
  credit,
}: Pick<TEntryLineFormValues, 'foreignAmount' | 'debit' | 'credit'>): string | null =>
  foreignAmount === null
    ? null
    : computeLineRate(toForeignText(foreignAmount), (debit ?? 0) + (credit ?? 0));

/**
 * The side of a line: the one its amount is on or, before it has one, the one the other lines are
 * short of. `null` while neither tells.
 */
const getLineSide = (
  line: TEntryLineFormValues,
  others: TEntryLineFormValues[],
): EEntrySide | null => {
  if ((line.debit ?? 0) > 0) return EEntrySide.Debit;
  if ((line.credit ?? 0) > 0) return EEntrySide.Credit;
  const excess = sumBy(others, ({ debit, credit }) => (debit ?? 0) - (credit ?? 0));
  if (excess === 0) return null;
  return excess > 0 ? EEntrySide.Credit : EEntrySide.Debit;
};

/** "Ứng trước" and "Hợp đồng": what the money is for, whatever the account and the side. */
const TYPES_OF_THE_USER: readonly EExchangeRateType[] = [
  EExchangeRateType.Advance,
  EExchangeRateType.Contract,
];

/** On another account, "Thực tế" and "Ghi sổ" are picked again even where the user chose one. */
export const isTypeKeptOnAccount = ({
  rateType,
  isRateTypeChosen,
}: Pick<TEntryLineFormValues, 'rateType' | 'isRateTypeChosen'>): boolean =>
  isRateTypeChosen && rateType !== null && TYPES_OF_THE_USER.includes(rateType);

/** Where an account is taken down: money paid out, a receivable collected, a payable paid. */
const BOOK_RATE_SIDES: Partial<Record<EAccountType, EEntrySide>> = {
  [EAccountType.Asset]: EEntrySide.Credit,
  [EAccountType.Liability]: EEntrySide.Debit,
};

/**
 * "Loại tỷ giá", dòng Chọn sẵn: "Ghi sổ" where the account is taken down, "Thực tế" anywhere else.
 * "Ứng trước" and "Hợp đồng" are for the user to choose.
 */
export const pickRateType = ({ type }: IAccountView, side: EEntrySide): EExchangeRateType =>
  BOOK_RATE_SIDES[type] === side ? EExchangeRateType.Book : EExchangeRateType.Actual;

/**
 * The line has its three foreign boxes, in an entry in a foreign currency. An account no longer in
 * the chart leaves the line as it was saved.
 */
export const isForeignLine = (
  { rateType }: Pick<TEntryLineFormValues, 'rateType'>,
  account: IAccountView | undefined,
): boolean => (account ? takesForeignAmount(account) : rateType !== null);

const NO_FOREIGN_BOXES = { rateType: null, isRateTypeChosen: false, foreignAmount: null } as const;

interface ILineCurrency {
  /** Of the row once changed. `undefined` without one, and for one no longer in the chart. */
  account: IAccountView | undefined;
  /** Of the entry. */
  currencyCode: string;
  /** Known where the row comes with one, as from a posting suggestion. */
  side?: EEntrySide;
}

/**
 * A row with `patch` in it, its foreign boxes following (UC 4.2 bước 5): none on a line in dong; on
 * the others a type picked again for the side the line is now on, until the user chooses one.
 */
export const patchLine = (
  lines: TEntryLineFormValues[],
  index: number,
  patch: Partial<TEntryLineFormValues>,
  { account, currencyCode, side }: ILineCurrency,
): TEntryLineFormValues => {
  const line = { ...(lines[index] ?? EMPTY_ENTRY_LINE), ...patch };
  if (currencyCode === ACCOUNTING_CURRENCY || !isForeignLine(line, account)) {
    return { ...line, ...NO_FOREIGN_BOXES };
  }
  if (!account || line.isRateTypeChosen) return line;
  const others = lines.filter((_, at) => at !== index);
  const lineSide = side ?? getLineSide(line, others);
  const picked = lineSide ? pickRateType(account, lineSide) : line.rateType;
  return { ...line, rateType: picked ?? EExchangeRateType.Actual };
};

/**
 * What the fund source of a line holds: the currency of the entry beside a foreign amount, dong on
 * any other line.
 */
export const getSourceCurrency = (
  { rateType }: Pick<TEntryLineFormValues, 'rateType'>,
  entryCurrency: string,
): string => (rateType === null ? ACCOUNTING_CURRENCY : entryCurrency);

/**
 * "Số tiền Việt điền sẵn theo tỷ giá ghi sổ": the line pays out of a fund source at "Ghi sổ", so the
 * system fills in its dong. Nothing typed on "Nợ": the line is, or is about to be, on "Có". Only a
 * line of cash has a fund source, which tells where its account is not in the chart, or not yet.
 */
export const isFilledAtBookRate = (
  { rateType, debit, fundSource }: Pick<TEntryLineFormValues, 'rateType' | 'debit' | 'fundSource'>,
  account: IAccountView | undefined,
): boolean =>
  fundSource !== null &&
  rateType === EExchangeRateType.Book &&
  (debit ?? 0) <= 0 &&
  (account === undefined || isForeignCashAccount(account));

/** The line pays more than its fund source holds in the currency (UC 4.2, 5e). */
export const isOverBalance = (foreignAmount: number | null, bookRate: IBookRate): boolean =>
  foreignAmount !== null &&
  foreignAmount > 0 &&
  isOverForeignBalance(toForeignText(foreignAmount), bookRate);

/** What the system fills in; `null` leaves the box to the user, who types from the balances. */
export const getBookDong = (foreignAmount: number, bookRate: IBookRate): number | null =>
  bookRate.rate === null || isOverBalance(foreignAmount, bookRate)
    ? null
    : computeBookDong(toForeignText(foreignAmount), bookRate.rate);
