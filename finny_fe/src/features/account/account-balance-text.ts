import { EApiErrorCode } from '@finny/shared';

import { APP_PATHS } from '@/constants';
import { formatVnd, hasErrorCode } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { accountBalanceRefusalSchema } from './schemas';

import type { IAccountBalanceRefusal } from '@finny/shared';
import type { TFunction } from 'i18next';

/** What the backend says is left on the account (UC 4.2 1a); `null` for any other failure. */
export const findBalanceRefusal = (error: unknown): IAccountBalanceRefusal | null => {
  if (!hasErrorCode(error, EApiErrorCode.AccountHasBalance)) return null;
  return accountBalanceRefusalSchema.safeParse(error.details[0]).data ?? null;
};

const formatForeign = (amount: number, decimals: number): string =>
  formatVnNumber(amount, Number.isInteger(amount) ? 0 : decimals);

/** 1a, word for word: what is left where, and how much for someone who may see the books. */
export const describeBalanceLeft = (
  { code, accountCode, companyName, left }: IAccountBalanceRefusal,
  t: TFunction<'account'>,
): string => {
  const names = { code: accountCode, company: companyName };
  if (!left) return t(`balanceLeft.${code}_UNSEEN`, names);
  const amount = Math.abs(left.amount);
  return t(`balanceLeft.${code}`, {
    ...names,
    amount: left.currency
      ? `${formatForeign(amount, left.currency.decimals)} ${left.currency.code}`
      : formatVnd(amount, t),
    party: left.partyName,
    currency: left.currency?.code,
    side: t(left.amount < 0 ? 'balanceLeft.credit' : 'balanceLeft.debit'),
  });
};

/**
 * "Xem sổ" (UC 4.1 bước 5) of what is left, when the user may see it at the company they work in.
 * Written here: `@/features/journal`, which has the path, reads the accounts of this feature.
 */
export const findLedgerPath = (refusal: IAccountBalanceRefusal | null): string | null =>
  refusal?.left
    ? `${APP_PATHS.generalLedger}?${new URLSearchParams({ account: refusal.accountId }).toString()}`
    : null;
