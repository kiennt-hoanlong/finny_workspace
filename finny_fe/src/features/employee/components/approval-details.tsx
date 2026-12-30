import { useTranslation } from 'react-i18next';

import { PayrollDocumentButton } from '@/features/payroll-request';
import { formatVnDateTime } from '@/lib';
import { Badge, Callout, cn } from '@mindra-ui';

import { ApprovalCompareTable } from './approval-compare-table';
import styles from './employee.module.css';

import type { IPayrollApproval } from '@finny/shared';

/**
 * What the confirmer reads before deciding (confirming step 2, Figma 736:296659): the account in
 * use masked and the new one in full, who sent it and why, the bank document with "Mở" or
 * "Thiếu tệp" (QT-44.7a a), and the note of a number another record already uses (QT-44.7b a).
 */
export const ApprovalDetails = ({ approval }: { approval: IPayrollApproval }) => {
  const { t } = useTranslation(['employee', 'payrollRequest']);
  return (
    <>
      <ApprovalCompareTable approval={approval} />
      {approval.inUseBy ? (
        <Callout
          tone="warning"
          title={t('approval.inUse', {
            code: approval.inUseBy.code,
            company: approval.inUseBy.companyName,
          })}
        />
      ) : null}
      <dl className={cn(styles.pairs, 'mindra-text-sm-regular')}>
        <div className={styles.pair}>
          <dt>{t('approval.submittedBy')}</dt>
          <dd>
            {t('format.sentBy', {
              name: approval.submittedBy,
              time: formatVnDateTime(new Date(approval.submittedAt)),
            })}
          </dd>
        </div>
        <div className={styles.pair}>
          <dt>{t('approval.reason')}</dt>
          <dd>{approval.reason}</dd>
        </div>
        <div className={styles.pair}>
          <dt>{t('approval.document')}</dt>
          <dd className={styles.headerAside}>
            {approval.isMissingFile ? (
              <Badge variant="warning">{t('requests.missingFile', { ns: 'payrollRequest' })}</Badge>
            ) : (
              <>
                {approval.documentName}
                <PayrollDocumentButton fileName={approval.documentName} requestId={approval.id} />
              </>
            )}
          </dd>
        </div>
      </dl>
      <Callout title={t('approval.checkTitle')} tone="warning">
        {t('approval.checkDetail')}
      </Callout>
    </>
  );
};
