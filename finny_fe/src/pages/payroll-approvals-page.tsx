import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { EmployeeBreadcrumb, PendingApprovals } from '@/features/employee';

import styles from './user-page.module.css';

/**
 * "Đề nghị chờ tôi duyệt" (FIN-01 UC 4.8, Figma 739:84235). No permission cell: whoever holds the
 * approving role fixed on a request sees it (QT-44.7 f); the backend answers the list.
 */
export const PayrollApprovalsPage = () => {
  const { t } = useTranslation('employee');
  return (
    <section className={styles.page}>
      <PageTitle title={t('pendingApprovals.title')} />
      <EmployeeBreadcrumb current={t('pendingApprovals.title')} />
      <PendingApprovals />
    </section>
  );
};
