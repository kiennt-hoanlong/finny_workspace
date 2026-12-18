import { EEntrySide } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatBalance } from './format';

import type { ISidedAmount } from '@finny/shared';

/** How every book writes a balance: the amount, then "Nợ" or "Có". */
export const useBalanceFormat = (): ((balance: ISidedAmount) => string) => {
  const { t } = useTranslation('journal');
  const sideLabels = {
    [EEntrySide.Debit]: t('side.DEBIT'),
    [EEntrySide.Credit]: t('side.CREDIT'),
  };
  return (balance) => formatBalance(balance, sideLabels);
};
