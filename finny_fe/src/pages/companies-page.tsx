import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ForbiddenState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, usePermission } from '@/features/access';
import {
  CompanyBreadcrumb,
  CompanyList,
  CreateCompanyDialog,
  useCompanyListActionsQuery,
} from '@/features/company';
import { Button, cn } from '@mindra-ui';

import styles from './admin-page.module.css';

/** Placeholder rows while the list loads. */
const LOADING_ROWS = 2;

/**
 * FIN-01 UC 4.6, step 1 (Figma 739:96454): every company of the group, for a user with View on
 * FIN-01. "Thêm pháp nhân" shows when the backend says the user may add one (QT-32).
 */
export const CompaniesPage = () => {
  const { t } = useTranslation('company');
  const canView = usePermission(EAuditModule.Fin01, EPermissionAction.View);
  const canCreate = useCompanyListActionsQuery().data?.canCreate === true;
  const [isCreating, setIsCreating] = useState(false);

  if (!canView) return <ForbiddenState />;

  return (
    <section className={styles.page}>
      <PageTitle title={t('list.title')} />
      <CompanyBreadcrumb />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {canCreate ? (
          <div className={styles.actions}>
            <Button onClick={() => setIsCreating(true)}>{t('list.create')}</Button>
          </div>
        ) : null}
      </header>
      <CompanyList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
      <CreateCompanyDialog isOpen={isCreating} onClose={() => setIsCreating(false)} />
    </section>
  );
};
