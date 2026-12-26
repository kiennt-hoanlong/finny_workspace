import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import {
  EmployeeBreadcrumb,
  EmployeeFormDialog,
  EmployeeList,
  EmployeeListToolbar,
  getEmployeePath,
  useArrivalNotice,
  useEmployeeListActionsQuery,
} from '@/features/employee';
import { Badge, Button, Callout, cn } from '@mindra-ui';

import styles from './user-page.module.css';

const LOADING_ROWS = 6;

const EmployeesContent = () => {
  const { t } = useTranslation('employee');
  const company = useSessionQuery().data?.activeCompany;
  const { data: actions } = useEmployeeListActionsQuery();
  const [isCreating, setIsCreating] = useState(false);
  const navigate = useNavigate();
  // "Đã xóa hồ sơ nhân viên NV012" (Bảng 3.6), handed over by the record page.
  const notice = useArrivalNotice();

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <EmployeeBreadcrumb current={t('page.title')} />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? (
          <Badge variant="secondary">{t('page.atCompany', { company: company.name })}</Badge>
        ) : null}
        {actions?.canCreate ? (
          <Button className={styles.create} onClick={() => setIsCreating(true)}>
            {t('action.create')}
          </Button>
        ) : null}
        {actions && !actions.canCreate ? (
          <p className={cn(styles.create, styles.viewOnly, 'mindra-text-sm-regular')}>
            {t('viewOnly')}
          </p>
        ) : null}
      </header>
      {notice ? <Callout title={notice} tone="success" /> : null}
      <EmployeeListToolbar />
      <EmployeeList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
      {isCreating ? (
        <EmployeeFormDialog
          companyName={company?.name ?? ''}
          onClose={() => setIsCreating(false)}
          onSaved={(saved) => {
            void navigate(getEmployeePath(saved.id), {
              state: { notice: t('done.saved', { code: saved.code }) },
            });
          }}
        />
      ) : null}
    </section>
  );
};

/**
 * FIN-01 UC 4.8, step 1 (Figma 739:101223): the records of the working company to anyone with
 * View of the FIN-01-HR row; "Thêm nhân viên" for HR only (2a).
 */
export const EmployeesPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01Hr}>
    <EmployeesContent />
  </PermissionGate>
);
