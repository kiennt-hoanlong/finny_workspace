import { useTranslation } from 'react-i18next';

import styles from './payroll-request.module.css';

import type { IPayrollAccount } from '@finny/shared';

/** The three pieces of a payroll account (QT-44.1), to read only, the number masked (QT-21a b). */
export const PayrollAccountPairs = ({ account }: { account: IPayrollAccount }) => {
  const { t } = useTranslation('payrollRequest');
  const pairs = [
    [t('field.bankId'), account.bank.name],
    [t('field.accountNo'), account.accountNo],
    [t('field.holder'), account.holder],
  ];
  return pairs.map(([label, value]) => (
    <div key={label} className={styles.pair}>
      <span className={styles.pairLabel}>{label}</span>
      <span className={styles.pairValue}>{value}</span>
    </div>
  ));
};
