import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { formatMonth, generalLedgerPath } from '@/features/journal';

import type { IDiscrepancySubject } from '@finny/shared';

/** The account of a line: it opens the general ledger of that account for the period (bước 7). */
export const AccountLink = ({
  account,
  period,
}: Pick<IDiscrepancySubject, 'account' | 'period'>) => {
  const { t } = useTranslation('reconciliation');
  const to = generalLedgerPath({
    account: account.id,
    from: period.startDate,
    to: period.endDate,
  });

  return (
    <Link
      onClick={(event) => event.stopPropagation()}
      title={account.name}
      to={to}
      aria-label={t('lines.openLedger', {
        account: account.code,
        period: formatMonth(period.startDate),
      })}
    >
      {account.code}
    </Link>
  );
};
