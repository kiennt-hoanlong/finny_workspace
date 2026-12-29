import { ACCOUNTING_CURRENCY, TAccountCurrencyFields, takesForeignAmount } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** Where the difference between two rates goes (QT-15 h): a gain to 515, a loss to 635. */
const EXCHANGE_DIFFERENCE_ACCOUNTS: readonly string[] = ['515', '635'];

/** 515, 635 and the accounts under them, told by their number as the rule names them. */
export const isExchangeDifferenceAccount = (accountCode: string): boolean =>
  EXCHANGE_DIFFERENCE_ACCOUNTS.some((prefix) => accountCode.startsWith(prefix));

/** A foreign amount left out counts as 0 ("Ô nguyên tệ để trống"). */
export const hasForeignAmount = (foreignAmount: string | Prisma.Decimal | null): boolean =>
  Number(foreignAmount) > 0;

/** A line as far as the currency of its entry goes. */
export interface ICurrencyLine {
  /** `undefined`: no account the company sees. */
  account: TAccountCurrencyFields | undefined;
  foreignAmount: string | Prisma.Decimal | null;
}

/**
 * A line of an entry in a foreign currency whose account follows that currency, and which moves none
 * of it: only the dong of the balance change.
 */
export const movesDongAlone = ({ account, foreignAmount }: ICurrencyLine): boolean =>
  account !== undefined && takesForeignAmount(account) && !hasForeignAmount(foreignAmount);

const isOnExchangeDifference = ({ account }: ICurrencyLine): boolean =>
  account !== undefined && isExchangeDifferenceAccount(account.code);

/**
 * "Bút toán đánh giá lại thuần" (QT-15 h): what is left between 515 or 635 and balances that move by
 * their dong alone, be it a balance revalued at the end of a period or the odd dong of one that has
 * run out. The only entry whose lines may have a foreign amount of 0.
 */
export const isRevaluationEntry = (
  entryCurrency: string,
  lines: readonly ICurrencyLine[],
): boolean =>
  entryCurrency !== ACCOUNTING_CURRENCY &&
  lines.some(isOnExchangeDifference) &&
  lines.every((line) => isOnExchangeDifference(line) || movesDongAlone(line));
