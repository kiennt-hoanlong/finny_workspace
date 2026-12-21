import { useTranslation } from 'react-i18next';

import {
  Callout,
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { PayrollSectionCard } from './payroll-section-card';
import styles from './payroll-skipped-employees.module.css';

import type { IPayrollImportDetail } from '@finny/shared';

/**
 * The employees a file was taken in without (design 4.16 bước 4): the notice that says what it
 * means for the books, then the "Nhân viên bị bỏ qua" card, by row of the file, which is named under
 * each code: a row left without a code is found no other way. The job title comes from the employee
 * record, so a code the company has no record of has none.
 */
export const PayrollSkippedEmployees = ({ detail }: { detail: IPayrollImportDetail }) => {
  const { t } = useTranslation('payrollImport');
  const month = formatSalaryMonth(detail.salaryMonth);
  const count = detail.skippedCount;
  const skipped = formatVnNumber(count, 0);
  const imported = formatVnNumber(detail.employeeCount, 0);

  return (
    <>
      <Callout title={t('detail.skippedNotice.title', { count, total: skipped })} tone="warning">
        {t('detail.skippedNotice.description', { imported, skipped })}
      </Callout>
      <PayrollSectionCard
        note={t('detail.skippedCard.count', { count, total: skipped })}
        title={t('detail.skippedCard.title')}
      >
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.code}>
                {t('detail.skippedCard.column.employeeCode')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.jobTitle}>
                {t('detail.skippedCard.column.jobTitle')}
              </GridHeaderCell>
              <GridHeaderCell>{t('detail.skippedCard.column.reason')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {detail.skipped.map((employee) => (
              <GridRow key={employee.lineNo}>
                <GridCell>
                  {employee.employeeCode || (
                    <span className={styles.muted}>{t('detail.skippedCard.noCode')}</span>
                  )}
                  <span className={cn(styles.line, styles.muted, 'mindra-text-xs-regular')}>
                    {t('filePlace.row', { line: employee.lineNo })}
                  </span>
                </GridCell>
                <GridCell>{employee.jobTitle}</GridCell>
                <GridCell>{t(`detail.skippedCard.reason.${employee.reason}`, { month })}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </PayrollSectionCard>
    </>
  );
};
