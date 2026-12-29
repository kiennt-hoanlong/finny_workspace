import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { PayrollRequestsTable, PayrollRequestStatusFilter } from '@/features/payroll-request';
import { getErrorTextKey, useKeptRead } from '@/lib';
import { Card, CardHeader, CardTitle, cn, Skeleton } from '@mindra-ui';

import { usePayrollRequestsQuery } from '../use-payroll-requests';
import styles from './employee.module.css';

import type { EPayrollRequestStatus } from '@finny/shared';

/**
 * "Đề nghị đổi tài khoản nhận lương" (sending step 5, Figma 736:295904): every request of the
 * record, in any state, in the table "Hồ sơ của tôi" shows its owner (Bảng 3.8). "Mở" shows to
 * whoever holds the HR role at the record's company (QT-44.2 g).
 */
export const PayrollRequestsCard = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation(['employee', 'common']);
  const [status, setStatus] = useState<EPayrollRequestStatus | ''>('');
  const { data: rows, failure } = useKeptRead(usePayrollRequestsQuery(employeeId, status));

  const renderRows = () => {
    if (failure) {
      return (
        <ReadFailure
          describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
          error={failure.error}
          onRetry={failure.onRetry}
        />
      );
    }
    if (!rows) return <Skeleton aria-busy="true" />;
    if (rows.length > 0) return <PayrollRequestsTable rows={rows} />;
    return <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('requests.empty')}</p>;
  };

  return (
    <Card className={cn(styles.card, styles.wide)}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('requests.title')}</CardTitle>
        <PayrollRequestStatusFilter onChange={setStatus} value={status} />
      </CardHeader>
      {renderRows()}
    </Card>
  );
};
