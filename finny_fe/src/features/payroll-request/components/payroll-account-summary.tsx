import { useTranslation } from 'react-i18next';

import { Callout, cn } from '@mindra-ui';

import { composePayrollAccountView } from '../payroll-account-view';
import styles from './payroll-request.module.css';

import type { IProfilePersonalData } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TPayrollAccountNotice } from '../payroll-account-view';

interface IPayrollAccountSummaryProps {
  block: IProfilePersonalData;
  /** The buttons of the header, for someone who may send or withdraw a request. */
  children?: ReactNode;
}

const Notice = ({ notice }: { notice: TPayrollAccountNotice }) => {
  const { t } = useTranslation('payrollRequest');
  if (notice.type === 'pending') {
    const kind = t(`kindWord.${notice.kind}`);
    return <Callout title={t('notice.pending', { kind, date: notice.date })} tone="info" />;
  }
  if (notice.type === 'rejected') {
    return <Callout title={t('notice.rejected', notice)} tone="warning" />;
  }
  return (
    <p className={cn(styles.note, 'mindra-text-sm-regular')}>
      {t(`notice.${notice.type}`, notice)}
    </p>
  );
};

/**
 * "Tài khoản nhận lương" of one of the user's own records (FIN-01 UC 4.2, Figma 736:369342): the
 * account in use, masked, never editable here, and the sentence of H1a or H1b under it.
 */
export const PayrollAccountSummary = ({ block, children }: IPayrollAccountSummaryProps) => {
  const { t } = useTranslation('payrollRequest');
  const account = block.payrollAccount;
  const pairs: [string, string][] = account
    ? [
        [t('field.bankId'), account.bank.name],
        [t('field.accountNo'), account.accountNo],
        [t('field.holder'), account.holder],
      ]
    : [];
  return (
    <div className={styles.block}>
      <div className={styles.blockHeader}>
        <h3 className="mindra-text-sm-semibold">{t('title')}</h3>
        {children ? <div className={styles.actions}>{children}</div> : null}
      </div>
      {pairs.map(([label, value]) => (
        <div key={label} className={styles.pair}>
          <span className={styles.pairLabel}>{label}</span>
          <span>{value}</span>
        </div>
      ))}
      {composePayrollAccountView(block).notices.map((notice) => (
        <Notice key={notice.type} notice={notice} />
      ))}
    </div>
  );
};
