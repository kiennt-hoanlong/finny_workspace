import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { BREAKPOINT_QUERIES, Button, Callout, cn, Skeleton, useMediaQuery } from '@mindra-ui';

import { usePartnerBankAccountsQuery } from '../use-partner-bank-accounts';
import styles from './partner-bank-account-card.module.css';
import { PartnerBankAccountItems } from './partner-bank-account-items';
import { PartnerBankAccountTable } from './partner-bank-account-table';

import type { IPartnerBankAccount } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountListProps {
  accounts: IPartnerBankAccount[];
  /** Left out when the accounts only read: a merged partner, or a user who may change none. */
  actions?: IPartnerBankAccountRowActions;
}

/** The accounts as a grid from a tablet up and as items on a phone, or that there is none. */
const PartnerBankAccountList = ({ accounts, actions }: IPartnerBankAccountListProps) => {
  const { t } = useTranslation('partner');
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);

  if (accounts.length === 0) {
    return <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('bank.empty')}</p>;
  }
  if (!isTablet) return <PartnerBankAccountItems accounts={accounts} actions={actions} />;
  return <PartnerBankAccountTable accounts={accounts} actions={actions} isWide={isDesktop} />;
};

interface IPartnerBankAccountContentProps {
  partnerId: string;
  /** Left out when the accounts only read: a merged partner, or a user who may change none. */
  actions?: IPartnerBankAccountRowActions;
}

/**
 * What the card "Tài khoản ngân hàng" holds under its header: the accounts, or why they could
 * not be read. When reading them again fails, the accounts already on screen stay under the
 * notice, as the partner itself does on the page.
 */
export const PartnerBankAccountContent = ({
  partnerId,
  actions,
}: IPartnerBankAccountContentProps) => {
  const { t } = useTranslation('partner');
  const query = usePartnerBankAccountsQuery(partnerId);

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
  const notice = query.isError ? (
    <Callout
      className={styles.notice}
      title={t(getErrorTextKey(query.error), { ns: 'common' })}
      tone="destructive"
    >
      <Button onClick={handleRetry} size="sm" variant="outline">
        {t('error.retry', { ns: 'common' })}
      </Button>
    </Callout>
  ) : null;
  if (query.isLoadingError) return notice;
  return (
    <>
      {notice}
      <PartnerBankAccountList accounts={query.data} actions={actions} />
    </>
  );
};
