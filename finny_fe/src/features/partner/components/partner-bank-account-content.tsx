import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { BREAKPOINT_QUERIES, Button, Callout, cn, Skeleton, useMediaQuery } from '@mindra-ui';

import { usePartnerBankAccountsQuery } from '../use-partner-bank-accounts';
import styles from './partner-bank-account-card.module.css';
import { PartnerBankAccountItems } from './partner-bank-account-items';
import { PartnerBankAccountTable } from './partner-bank-account-table';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountContentProps {
  partnerId: string;
  /** Left out for a merged partner, whose accounts only read. */
  actions?: IPartnerBankAccountRowActions;
}

/**
 * What the card "Tài khoản ngân hàng" holds under its header: the accounts as a grid from a
 * tablet up and as items on a phone, or why there is none to show.
 */
export const PartnerBankAccountContent = ({
  partnerId,
  actions,
}: IPartnerBankAccountContentProps) => {
  const { t } = useTranslation('partner');
  const query = usePartnerBankAccountsQuery(partnerId);
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) {
    return (
      <div aria-busy="true" className={styles.loading}>
        <Skeleton className={styles.skeleton} />
        <Skeleton className={styles.skeleton} />
      </div>
    );
  }
  if (query.isError) {
    return (
      <Callout
        className={styles.notice}
        title={t(getErrorTextKey(query.error), { ns: 'common' })}
        tone="destructive"
      >
        <Button onClick={handleRetry} size="sm" variant="outline">
          {t('error.retry', { ns: 'common' })}
        </Button>
      </Callout>
    );
  }
  if (query.data.length === 0) {
    return <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('bank.empty')}</p>;
  }
  if (!isTablet) return <PartnerBankAccountItems accounts={query.data} actions={actions} />;
  return <PartnerBankAccountTable accounts={query.data} actions={actions} isWide={isDesktop} />;
};
