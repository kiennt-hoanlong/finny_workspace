import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import {
  Button,
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatSkipReason } from '../file-text';
import { usePayrollErrorFileDownload } from '../use-payroll-error-file-download';
import { PayrollSectionCard } from './payroll-section-card';
import styles from './payroll-skipped-employees.module.css';

import type { IPayrollImportDetail } from '@finny/shared';

/** "Tải tệp lỗi": the rows left out, to put right and take in again. */
const ErrorFileButton = ({
  isDownloading,
  onClick,
}: {
  isDownloading: boolean;
  onClick: () => void;
}) => {
  const { t } = useTranslation('payrollImport');
  return (
    <Button disabled={isDownloading} onClick={onClick} size="sm" variant="outline">
      {isDownloading ? t('detail.skippedCard.downloading') : t('detail.skippedCard.download')}
    </Button>
  );
};

/**
 * "Nhân viên bị bỏ qua" (design 4.16 bước 3): the rows of the file taken in without, in their order,
 * each with everything it was left out for, which starts with the number of the row. The job title
 * comes from the employee record, so a code the company has no record of has none. "Tải tệp lỗi" is
 * for who may take a file in or post one: it holds what each person is paid.
 */
export const PayrollSkippedEmployees = ({ detail }: { detail: IPayrollImportDetail }) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const { t: tImport } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const canCreate = usePermission(EAuditModule.Fin13, EPermissionAction.Create);
  const canPost = usePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const errorFile = usePayrollErrorFileDownload(detail);
  const { salaryMonth, skipped, skippedCount } = detail;
  const count = { count: skippedCount, total: formatVnNumber(skippedCount, 0) };

  return (
    <PayrollSectionCard
      note={t('payrollImport:detail.skippedCard.count', count)}
      title={t('payrollImport:detail.skippedCard.title')}
      action={
        canCreate || canPost ? (
          <ErrorFileButton isDownloading={errorFile.isDownloading} onClick={errorFile.download} />
        ) : null
      }
    >
      {errorFile.errorText ? (
        <p className={cn(styles.failed, 'mindra-text-sm-regular')} role="alert">
          {errorFile.errorText}
        </p>
      ) : null}
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.code}>
              {t('payrollImport:detail.skippedCard.column.employeeCode')}
            </GridHeaderCell>
            <GridHeaderCell className={cn(styles.jobTitle, styles.fromTablet)}>
              {t('payrollImport:detail.skippedCard.column.jobTitle')}
            </GridHeaderCell>
            <GridHeaderCell>{t('payrollImport:detail.skippedCard.column.reason')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {skipped.map((employee) => (
            <GridRow key={employee.lineNo}>
              <GridCell>{employee.employeeCode || t('common:unnamed')}</GridCell>
              <GridCell className={styles.fromTablet}>
                {employee.jobTitle ?? t('common:unnamed')}
              </GridCell>
              <GridCell>
                {employee.reasons.map((reason) => {
                  const text = formatSkipReason(tImport, employee, reason, {
                    company,
                    salaryMonth,
                  });
                  return (
                    <p key={text} className={styles.reason}>
                      {text}
                    </p>
                  );
                })}
              </GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </PayrollSectionCard>
  );
};
