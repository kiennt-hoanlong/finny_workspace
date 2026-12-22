import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { DefaultAccountScreen } from '@/features/default-account';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** Placeholder rows while the list loads. */
const LOADING_ROWS = 4;

/** "Danh mục › Tài khoản ngầm định" (FIN-02 UC 4.12), for View of FIN-02 at the working company. */
export const DefaultAccountsPage = () => {
  const { t } = useTranslation('defaultAccount');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        <DefaultAccountScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
