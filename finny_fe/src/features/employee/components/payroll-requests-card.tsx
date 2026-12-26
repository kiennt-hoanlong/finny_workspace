import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { PayrollRequestsTable, PayrollRequestStatusFilter } from '@/features/payroll-request';
import { Card, CardHeader, CardTitle, cn } from '@mindra-ui';

import { usePayrollRequestsQuery } from '../use-payroll-requests';
import styles from './employee.module.css';

import type { EPayrollRequestStatus } from '@finny/shared';

/**
 * "Đề nghị đổi tài khoản nhận lương" (sending step 5, Figma 736:295904): every request of the
 * record, in any state, in the table "Hồ sơ của tôi" shows its owner (Bảng 3.8). "Mở" shows to
 * whoever holds the HR role at the record's company (QT-44.2 g).
 */
export const PayrollRequestsCard = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation('employee');
  const [status, setStatus] = useState<EPayrollRequestStatus | ''>('');
  const { data: rows } = usePayrollRequestsQuery(employeeId, status);

  return (
    <Card className={cn(styles.card, styles.wide)}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('requests.title')}</CardTitle>
        <PayrollRequestStatusFilter onChange={setStatus} value={status} />
      </CardHeader>
      {rows && rows.length > 0 ? (
        <PayrollRequestsTable rows={rows} />
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('requests.empty')}</p>
      )}
    </Card>
  );
};
