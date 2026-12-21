import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { AccountingPolicyScreen } from '@/features/accounting-policy';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** Placeholder rows while a tab loads. */
const LOADING_ROWS = 4;

/** "Danh mục › Chính sách kế toán" (FIN-02 UC 4.7), for View of FIN-02 at the working company. */
export const AccountingPoliciesPage = () => {
  const { t } = useTranslation('accountingPolicy');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        <AccountingPolicyScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
