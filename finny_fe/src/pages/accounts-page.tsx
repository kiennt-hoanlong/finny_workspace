import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountScreen } from '@/features/account';
import { useSessionQuery } from '@/features/auth';
import { Callout } from '@mindra-ui';

import styles from './admin-page.module.css';

/** Placeholder rows while the chart loads. */
const LOADING_ROWS = 8;

/** UC 4.1 4b: the refusal, with its own sentence for whoever holds the administrator role. */
const AccountsRefusal = () => {
  const { t } = useTranslation('account');
  const isAdministrator = useSessionQuery().data?.isAdministrator === true;
  return (
    <Callout
      title={isAdministrator ? t('error.administrator') : t('error.forbidden')}
      tone="destructive"
    />
  );
};

/** "Danh mục › Hệ thống tài khoản" (FIN-02 UC 4.1, 4.2), for View of FIN-02 at the working company. */
export const AccountsPage = () => {
  const { t } = useTranslation('account');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountsRefusal />}
        module={EAuditModule.Fin02}
      >
        <AccountScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
