import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import {
  isPayrollRequestFiltered,
  PayrollRequestFilters,
  PayrollRequestsTable,
} from '@/features/payroll-request';
import { getErrorTextKey, useKeptRead } from '@/lib';
import { Card, CardHeader, CardTitle, cn } from '@mindra-ui';

import { usePayrollRequestsQuery } from '../use-payroll-requests';
import styles from './employee.module.css';

import type { IPayrollRequestFilter } from '@finny/shared';

/**
 * "Đề nghị đổi tài khoản nhận lương" (sending step 5, Figma 736:295904): every request of the
 * record, in any state, in the table "Hồ sơ của tôi" shows its owner (Bảng 3.8). "Mở" shows to
 * whoever holds the HR role at the record's company (QT-44.2 g).
 */
export const PayrollRequestsCard = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation(['employee', 'common', 'payrollRequest']);
  const [filter, setFilter] = useState<IPayrollRequestFilter>({});
  const read = useKeptRead(usePayrollRequestsQuery(employeeId, filter));
  const rows = read.data;

  const renderRows = () => {
    if (!rows) {
      return (
        <ChoiceReadNotice
          describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
          reads={[read]}
        />
      );
    }
    if (rows.length > 0) return <PayrollRequestsTable rows={rows} />;
    return (
      <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
        {isPayrollRequestFiltered(filter)
          ? t('requests.noMatch', { ns: 'payrollRequest' })
          : t('requests.empty')}
      </p>
    );
  };

  return (
    <Card className={cn(styles.card, styles.wide)}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('requests.title')}</CardTitle>
        <PayrollRequestFilters filter={filter} onChange={setFilter} />
      </CardHeader>
      {renderRows()}
    </Card>
  );
};
