import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ForbiddenState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, usePermission } from '@/features/access';
import { DepartmentBreadcrumb, DepartmentScreen } from '@/features/department';

import styles from './admin-page.module.css';

/** Placeholder rows while the tree loads. */
const LOADING_ROWS = 5;

/**
 * FIN-01 UC 4.7 (Figma 736:295173): the department tree of the working company, for a user with
 * View on the FIN-01-HR row there.
 */
export const DepartmentsPage = () => {
  const { t } = useTranslation('department');
  const canView = usePermission(EAuditModule.Fin01Hr, EPermissionAction.View);

  if (!canView) return <ForbiddenState />;

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <DepartmentBreadcrumb />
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
