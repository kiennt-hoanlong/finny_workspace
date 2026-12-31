import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate, RefusedScreen } from '@/features/access';
import {
  EmployeeBreadcrumb,
  EmployeeDetail,
  EMPLOYEES_PATH,
  useArrivalNotice,
  useEmployeeQuery,
} from '@/features/employee';
import { hasErrorCode, isApiError, useKeptRead } from '@/lib';

import styles from './user-page.module.css';

/**
 * The record page (FIN-01 UC 4.8, Figma 736:295904). A record of another company is not found, or
 * refused to whoever holds no role there (mục 6 dòng 11): the server decides and logs it. The record
 * read stays, with a dialog over it, while reading it again fails.
 */
const EmployeeRecord = ({ id }: { id: string }) => {
  const { t } = useTranslation('employee');
  const navigate = useNavigate();
  const { data: employee, failure } = useKeptRead(useEmployeeQuery(id));
  // "Đã thêm hồ sơ nhân viên NV020" (Bảng 3.6), handed over by the list after an add.
  const notice = useArrivalNotice();

  if (failure) {
    if (isApiError(failure.error, 404)) return <NotFoundState />;
    if (hasErrorCode(failure.error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
      return <RefusedScreen />;
    }
    return <ErrorState onRetry={failure.onRetry} requestId={failure.requestId} />;
  }
  if (!employee) return <ListSkeleton rows={4} />;
  return (
    <>
      <PageTitle title={`${employee.code} ${employee.fullName}`} />
      {/* Another record is another page: its dialogs start over. */}
      <EmployeeDetail
        key={employee.id}
        employee={employee}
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
