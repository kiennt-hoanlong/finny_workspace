import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { CompanyList, CreateCompanyDialog, useCompanyListActionsQuery } from '@/features/company';
import { Button, cn } from '@mindra-ui';

import styles from './admin-page.module.css';

/** Placeholder rows while the list loads. */
const LOADING_ROWS = 2;

const CompaniesContent = () => {
  const { t } = useTranslation('company');
  const canCreate = useCompanyListActionsQuery().data?.canCreate === true;
  const [isCreating, setIsCreating] = useState(false);
  const openCreate = (): void => setIsCreating(true);

  return (
    <section className={styles.page}>
      <PageTitle title={t('list.title')} />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {canCreate ? (
          <div className={styles.actions}>
            <Button onClick={openCreate}>{t('list.create')}</Button>
          </div>
        ) : null}
      </header>
      <CompanyList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        onCreate={canCreate ? openCreate : undefined}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
      <CreateCompanyDialog isOpen={isCreating} onClose={() => setIsCreating(false)} />
    </section>
  );
};

/**
 * FIN-01 UC 4.6, step 1 (Figma 822:11343): every company of the group, for a user with View on
 * FIN-01. "Thêm pháp nhân" shows when the backend says the user may add one (QT-32).
 */
export const CompaniesPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01}>
    <CompaniesContent />
  </PermissionGate>
);
