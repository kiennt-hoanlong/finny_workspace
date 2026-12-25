import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { EmployeeBreadcrumb } from '@/features/employee';
import { PendingApprovals } from '@/features/pending-approval';

import styles from './user-page.module.css';

/**
 * "Đề nghị chờ tôi duyệt" (FIN-01 Bảng 3.8, Figma 739:84235). No permission cell: whoever holds
 * the approving role of a request sees it (QT-44.7 f, QT-24.2 f); the backend answers the list.
 */
export const PayrollApprovalsPage = () => {
  const { t } = useTranslation('pendingApproval');
  return (
    <section className={styles.page}>
      <PageTitle title={t('title')} />
      <EmployeeBreadcrumb current={t('title')} />
      <PendingApprovals />
    </section>
  );
};
