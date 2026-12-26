import { EEmployeePersonalField } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Button, Card, CardHeader, CardTitle, cn } from '@mindra-ui';

import styles from './employee.module.css';

import type { IEmployeeDetail } from '@finny/shared';

import type { useRevealedNumbers } from './use-revealed-numbers';

interface IPayrollAccountCardProps {
  employee: IEmployeeDetail;
  revealed: ReturnType<typeof useRevealedNumbers>;
}

/**
 * "Tài khoản nhận lương" (Figma 736:295904): read-only; it changes only through a request its
 * owner sends on "Hồ sơ của tôi". A record whose owner cannot send one says why in grey (2b).
 */
export const PayrollAccountCard = ({ employee, revealed }: IPayrollAccountCardProps) => {
  const { t } = useTranslation('employee');
  const account = employee.payrollAccount;
  const field = EEmployeePersonalField.BankAccountNo;
  return (
    <Card className={styles.card}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('payroll.title')}</CardTitle>
      </CardHeader>
      <div className={styles.cardBody}>
        {account ? (
          <dl className={cn(styles.pairs, 'mindra-text-sm-regular')}>
            <div className={styles.pair}>
              <dt>{t('payroll.bank')}</dt>
              <dd>{account.bank.name}</dd>
            </div>
            <div className={styles.pair}>
              <dt>{t('payroll.accountNo')}</dt>
              <dd className={styles.headerAside}>
                {revealed.shown[field] ?? account.accountNo}
                {employee.actions.canReveal ? (
                  <Button
                    disabled={revealed.isPending}
                    onClick={() => revealed.reveal(field)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {t('action.reveal')}
                  </Button>
                ) : null}
              </dd>
            </div>
            <div className={styles.pair}>
              <dt>{t('payroll.holder')}</dt>
              <dd>{account.holder}</dd>
            </div>
            {employee.payrollAccountChangedAt ? (
              <div className={styles.pair}>
                <dt>{t('payroll.changedAt')}</dt>
                <dd>{formatVnDateTime(new Date(employee.payrollAccountChangedAt))}</dd>
              </div>
            ) : null}
          </dl>
        ) : (
          <p className={cn(styles.note, 'mindra-text-sm-regular')}>{t('payroll.none')}</p>
        )}
        {employee.payrollRequestHint ? (
          <p className={cn(styles.note, 'mindra-text-xs-regular')}>
            {t(`payroll.hint.${employee.payrollRequestHint}`, { code: employee.code })}
          </p>
        ) : null}
      </div>
    </Card>
  );
};
