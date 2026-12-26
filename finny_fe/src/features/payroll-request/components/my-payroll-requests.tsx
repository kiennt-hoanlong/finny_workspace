import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { Callout, cn } from '@mindra-ui';

import { useMyPayrollRequestsQuery } from '../hooks';
import styles from './payroll-request.module.css';
import { PayrollRequestsTable, PayrollRequestStatusFilter } from './payroll-requests-table';

import type { EPayrollRequestStatus } from '@finny/shared';

/**
 * The requests of one of the user's own records on "Hồ sơ của tôi" (sending step 5): the owner
 * sees them all without the HR permission, with "Mở" on the documents of the ones they sent.
 */
export const MyPayrollRequests = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation('payrollRequest');
  const { t: tCommon } = useTranslation('common');
  const [status, setStatus] = useState<EPayrollRequestStatus | ''>('');
  const { data: rows, error } = useMyPayrollRequestsQuery(employeeId, status);

  return (
    <div className={styles.block}>
      <div className={styles.blockHeader}>
        <h3 className="mindra-text-sm-semibold">{t('requests.title')}</h3>
        <PayrollRequestStatusFilter onChange={setStatus} value={status} />
      </div>
      {error ? <Callout title={tCommon(getErrorTextKey(error))} tone="destructive" /> : null}
      {rows && rows.length > 0 ? <PayrollRequestsTable rows={rows} /> : null}
      {rows?.length === 0 ? (
        <p className={cn(styles.note, 'mindra-text-sm-regular')}>{t('requests.empty')}</p>
      ) : null}
    </div>
  );
};
