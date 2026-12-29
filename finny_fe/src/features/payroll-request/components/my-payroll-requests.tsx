import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { getErrorTextKey, useKeptRead } from '@/lib';
import { cn } from '@mindra-ui';

import { useMyPayrollRequestsQuery } from '../hooks';
import styles from './payroll-request.module.css';
import { PayrollRequestsTable, PayrollRequestStatusFilter } from './payroll-requests-table';

import type { EPayrollRequestStatus } from '@finny/shared';

/**
 * The requests of one of the user's own records on "Hồ sơ của tôi" (sending step 5): the owner
 * sees them all without the HR permission, with "Mở" on the documents of the ones they sent.
 */
export const MyPayrollRequests = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation(['payrollRequest', 'common']);
  const [status, setStatus] = useState<EPayrollRequestStatus | ''>('');
  const { data: rows, failure } = useKeptRead(useMyPayrollRequestsQuery(employeeId, status), {
    isKeptWhenRefused: true,
  });

  return (
    <div className={styles.block}>
      <div className={styles.blockHeader}>
        <h3 className="mindra-text-sm-semibold">{t('requests.title')}</h3>
        <PayrollRequestStatusFilter onChange={setStatus} value={status} />
      </div>
      {failure ? (
        <ReadFailure
          describeError={(error) => t(getErrorTextKey(error), { ns: 'common' })}
          error={failure.error}
          onRetry={failure.onRetry}
        />
      ) : null}
      {rows && rows.length > 0 ? <PayrollRequestsTable rows={rows} /> : null}
      {rows?.length === 0 ? (
        <p className={cn(styles.note, 'mindra-text-sm-regular')}>{t('requests.empty')}</p>
      ) : null}
    </div>
  );
};
