import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { subLedgerPath, TRACE_STATE } from '@/features/journal';
import { cn } from '@/lib/utils';

import styles from './cash-source.module.css';

import type { ICashSource } from '@finny/shared';

/** "Xem sổ" (UC 4.16 bước 1): the sub-ledger of the source, on the current period. */
export const CashSourceLedgerLink = ({
  source: { id, code, account },
}: {
  source: Pick<ICashSource, 'id' | 'code' | 'account'>;
}) => {
  const { t } = useTranslation('cashSource');
  return (
    <Link
      aria-label={t('action.viewLedgerOf', { code })}
      className={cn(styles.ledgerLink, 'mindra-text-sm-medium')}
      state={TRACE_STATE}
      to={subLedgerPath({ account: account.id, cashSource: id })}
    >
      {t('action.viewLedger')}
    </Link>
  );
};
