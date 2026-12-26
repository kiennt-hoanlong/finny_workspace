import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import {
  EmployeeBreadcrumb,
  EmployeeDetail,
  EMPLOYEES_PATH,
  useArrivalNotice,
  useEmployeeQuery,
} from '@/features/employee';
import { isApiError } from '@/lib';

import styles from './user-page.module.css';

/** The record page (FIN-01 UC 4.8, Figma 736:295904); a record of another company is not found. */
const EmployeeRecord = ({ id }: { id: string }) => {
  const { t } = useTranslation('employee');
  const navigate = useNavigate();
  const query = useEmployeeQuery(id);
  // "Đã thêm hồ sơ nhân viên NV020" (Bảng 3.6), handed over by the list after an add.
  const notice = useArrivalNotice();

  if (query.isPending) return <ListSkeleton rows={4} />;
  if (query.isError) {
    if (isApiError(query.error, 404)) return <NotFoundState />;
    return (
      <ErrorState
        requestId={isApiError(query.error) ? query.error.requestId : undefined}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }
  return (
    <>
      <PageTitle title={`${query.data.code} ${query.data.fullName}`} />
      <EmployeeDetail
        employee={query.data}
        initialNotice={notice}
        onDeleted={(code) => {
          void navigate(EMPLOYEES_PATH, { state: { notice: t('done.deleted', { code }) } });
        }}
      />
    </>
  );
};

const EmployeeDetailContent = () => {
  const { t } = useTranslation('employee');
  const { id } = useParams();
  return (
    <section className={styles.page}>
      <EmployeeBreadcrumb current={t('page.title')} />
      <AdminTabs />
      {id ? <EmployeeRecord id={id} /> : <NotFoundState />}
    </section>
  );
};

export const EmployeeDetailPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01Hr}>
    <EmployeeDetailContent />
  </PermissionGate>
);
