import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice } from '@/features/approval';
import { getErrorTextKey, useKeptRead } from '@/lib';
import { cn } from '@mindra-ui';

import { useMyPayrollRequestsQuery } from '../hooks';
import { isPayrollRequestFiltered } from '../payroll-request-filter';
import { PayrollRequestFilters } from './payroll-request-filters';
import styles from './payroll-request.module.css';
import { PayrollRequestsTable } from './payroll-requests-table';

import type { IPayrollRequestFilter } from '@finny/shared';

/**
 * The requests of one of the user's own records on "Hồ sơ của tôi" (sending step 5): the owner
 * sees them all without the HR permission, with "Mở" on the documents of the ones they sent.
 */
export const MyPayrollRequests = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation(['payrollRequest', 'common']);
  const [filter, setFilter] = useState<IPayrollRequestFilter>({});
  const read = useKeptRead(useMyPayrollRequestsQuery(employeeId, filter), {
    isKeptWhenRefused: true,
  });
  const rows = read.data;

  return (
    <div className={styles.block}>
      <div className={styles.blockHeader}>
        <h3 className="mindra-text-sm-semibold">{t('requests.title')}</h3>
        <PayrollRequestFilters filter={filter} onChange={setFilter} />
      </div>
      <ChoiceReadNotice
        describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
        reads={[read]}
      />
      {rows && rows.length > 0 ? <PayrollRequestsTable rows={rows} /> : null}
      {rows?.length === 0 ? (
        <p className={cn(styles.note, 'mindra-text-sm-regular')}>
          {t(isPayrollRequestFiltered(filter) ? 'requests.noMatch' : 'requests.empty')}
        </p>
      ) : null}
    </div>
  );
};
