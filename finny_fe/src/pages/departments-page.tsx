import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { DepartmentScreen } from '@/features/department';

import styles from './admin-page.module.css';

/** Placeholder rows while the tree loads. */
const LOADING_ROWS = 5;

const DepartmentsContent = () => {
  const { t } = useTranslation('department');

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <AdminTabs />
      <DepartmentScreen
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};

/**
 * FIN-01 UC 4.7 (Figma 736:295173, redrawn 824:13148 without the breadcrumb): the department tree of the working company, for a user with
 * View on the FIN-01-HR row there.
 */
export const DepartmentsPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01Hr}>
    <DepartmentsContent />
  </PermissionGate>
);
