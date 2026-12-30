import { EApiErrorCode } from '@finny/shared';

import { formatVnd, hasErrorCode } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { partnerRoleHoldsSchema } from './schemas';

import type { IPartnerCompanyBalance } from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** An amount or a count to show: neither hidden (`null`) nor nothing (0). */
const isOpen = (value: number | null): value is number => value !== null && value !== 0;

/** A key of `openBalance`. */
type TOpenBalanceKey = 'receivable' | 'payable' | 'both' | 'hidden' | 'drafts' | 'elsewhere';

const getOpenBalanceKey = ({
  company,
  hasBalance,
  receivable,
  payable,
}: IPartnerCompanyBalance): TOpenBalanceKey => {
  if (company === null) return 'elsewhere';
  // Both sides at 0: a backend one release behind, which sends no `hasBalance`.
  if (hasBalance === false || (receivable === 0 && payable === 0)) return 'drafts';
  if (isOpen(receivable) && isOpen(payable)) return 'both';
  if (isOpen(receivable)) return 'receivable';
  return isOpen(payable) ? 'payable' : 'hidden';
};

/**
 * What is open at a company, as UC 4.8 1a words it: "Đối tác còn số dư công nợ tại Hoàn Long: phải
 * thu 30.000.000 đ, phải trả 54.000.000 đ". The two sides are never set off, and one with nothing
 * is left out. Without figures where the user may not see them; the companies where they hold no
 * role share one sentence.
 */
const describeOpenBalance = (balance: IPartnerCompanyBalance, t: TTranslate): string =>
  t(`openBalance.${getOpenBalanceKey(balance)}`, {
    company: balance.company?.name,
    receivable: formatVnd(balance.receivable ?? 0, t),
    payable: formatVnd(balance.payable ?? 0, t),
  });

/**
 * UC 4.8 1a, before "Ngừng dùng": what the partner still has open, a line per company, then what
 * stopping it does. `null`: nothing is open. The sentence of the companies the user may not know
 * of comes alone, without the advice.
 */
export const formatDeactivationWarning = (
  balances: readonly IPartnerCompanyBalance[],
  t: TTranslate,
): string | null => {
  if (balances.length === 0) return null;
  const lines = balances.map((balance) => describeOpenBalance(balance, t));
  if (balances.every(({ company }) => company === null)) return lines.join('\n');
  const sentences = [...lines.map((line) => `${line}.`), t('detail.deactivateAdvice')];
  return sentences.join(balances.length === 1 ? ' ' : '\n');
};

/**
 * UC 4.2 S3c: why "Là khách hàng" or "Là nhà cung cấp" was not taken away, a line per company with
 * something open under it (QT-26 e). `null` for any other failure.
 */
export const findRoleInUseText = (error: unknown, t: TTranslate): string | null => {
  if (!hasErrorCode(error, EApiErrorCode.PartnerRoleInUse)) return null;
  const holds = partnerRoleHoldsSchema.safeParse(error.details).data;
  if (!holds?.length) return null;
  return holds
    .map(({ role, code, companyName, amount }) =>
      t(`roleInUse.${role}.${code}`, { company: companyName, amount: formatVnd(amount ?? 0, t) }),
    )
    .join('\n');
};

/**
 * Label of a line of "Công nợ hiện tại" on the compare page: the company the balance is at,
 * "Công nợ hiện tại tại Hoàn Long". `null`: the line of the companies where the user holds no
 * role, which the API does not name.
 */
export const formatPartnerBalanceLabel = (companyName: string | null, t: TTranslate): string =>
  companyName === null
    ? t('merge.compare.balance')
    : t('merge.compare.balanceAt', { company: companyName });

/**
 * Value of a line of "Công nợ hiện tại" (QT-11.1 b, c): what is open there, "Phải thu 15.000.000 đ ·
 * 2 chứng từ chưa ghi sổ". Where the API hides the figures, the line only says something is open.
 */
export const formatPartnerBalanceValue = (
  balance: IPartnerCompanyBalance,
  t: TTranslate,
): string => {
  const { receivable, payable, unpostedVoucherCount } = balance;
  if (receivable === null && payable === null && unpostedVoucherCount === null) {
    return describeOpenBalance(balance, t);
  }
  const parts = [
    isOpen(receivable) ? t('merge.compare.receivable', { amount: formatVnd(receivable, t) }) : '',
    isOpen(payable) ? t('merge.compare.payable', { amount: formatVnd(payable, t) }) : '',
    isOpen(unpostedVoucherCount)
      ? t('merge.compare.unpostedVouchers', {
          count: unpostedVoucherCount,
          total: formatVnNumber(unpostedVoucherCount, 0),
        })
      : '',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : t('merge.compare.nothing');
};
