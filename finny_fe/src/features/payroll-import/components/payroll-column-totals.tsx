import { PAYROLL_IMPORT_AMOUNT_COLUMNS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, formatVnNumber } from '@mindra-ui';

import styles from './payroll-column-totals.module.css';
import { PayrollSectionCard } from './payroll-section-card';

import type { TPayrollColumnTotals } from '@finny/shared';

/**
 * "Tổng theo cột của tệp" (UC 4.16 bước 4): each amount column of the template summed over the
 * employees taken in, in the order of the template, to hold against the file. The design has no
 * card for it yet. `null` for who may not see what people are paid (QT-59 d).
 */
export const PayrollColumnTotals = ({ totals }: { totals: TPayrollColumnTotals | null }) => {
  const { t } = useTranslation('payrollImport');

  return (
    <PayrollSectionCard title={t('detail.totals.title')}>
      {totals ? (
        <dl className={styles.totals}>
          {PAYROLL_IMPORT_AMOUNT_COLUMNS.map((column) => (
            <div key={column} className={styles.pair}>
              <dt className={cn(styles.label, 'mindra-text-xs-regular')}>
                {t(`detail.totals.column.${column}`)}
              </dt>
              <dd className={cn(styles.amount, 'mindra-text-sm-medium')}>
                {formatVnNumber(totals[column], 0)}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className={cn(styles.masked, 'mindra-text-sm-regular')}>{t('detail.masked')}</p>
      )}
    </PayrollSectionCard>
  );
};
