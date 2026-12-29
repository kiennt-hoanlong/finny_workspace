import { useId } from 'react';

import { PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, Input } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { useCancelPayrollImportForm } from '../use-cancel-payroll-import-form';
import styles from './cancel-payroll-import-dialog.module.css';
import { PayrollConfirmDialog } from './payroll-confirm-dialog';

import type { IPayrollImport } from '@finny/shared';

interface ICancelPayrollImportDialogProps {
  payrollImport: IPayrollImport;
  onClose: () => void;
  onCancelled: () => void;
}

/**
 * "Hủy lần nhập bảng lương 09/2026?" (design 4.16 bước 7, Figma 1476:310890: "Đóng" and the red
 * "Hủy lần nhập"), with the reason the UC asks for and the design leaves out (L6): it is kept on
 * every entry cancelled.
 */
export const CancelPayrollImportDialog = ({
  payrollImport,
  onClose,
  onCancelled,
}: ICancelPayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const reasonId = useId();
  const form = useCancelPayrollImportForm(payrollImport, onCancelled);
  const month = formatSalaryMonth(payrollImport.salaryMonth);
  const errorId = form.reasonText ? `${reasonId}-error` : undefined;

  return (
    <PayrollConfirmDialog
      closeLabel={t('action.cancel.close')}
      confirmLabel={t('action.cancel.confirm')}
      isPending={form.isPending}
      onClose={onClose}
      onConfirm={form.submit}
      pendingLabel={t('action.cancel.pending')}
      problem={form.problem}
      title={t('action.cancel.title', { month })}
      tone="destructive"
      description={t('action.cancel.description', {
        month,
        count: payrollImport.employeeCount,
      })}
    >
      <Field>
        <FieldLabel className={styles.required} htmlFor={reasonId}>
          {t('action.cancel.reason.label')}
        </FieldLabel>
        <Input
          aria-required
          aria-describedby={errorId}
          aria-invalid={Boolean(form.reasonText)}
          autoComplete="off"
          disabled={form.isPending}
          id={reasonId}
          maxLength={PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH}
          {...form.reasonInput}
        />
        <FieldError id={errorId}>{form.reasonText}</FieldError>
      </Field>
    </PayrollConfirmDialog>
  );
};
