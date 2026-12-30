import { useId } from 'react';

import { PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldError, FieldLabel, formatVnNumber, LimitedInput } from '@mindra-ui';

import { formatImportFile, formatSalaryMonth } from '../format';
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
 * "Hủy lần nhập lương tháng 07/2025?" (design 4.16, 7a, Figma 1665:235673), with the reason, which
 * is kept on every entry cancelled. The drafts of an import posted in part go too, for good.
 */
export const CancelPayrollImportDialog = ({
  payrollImport,
  onClose,
  onCancelled,
}: ICancelPayrollImportDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const reasonId = useId();
  const form = useCancelPayrollImportForm(payrollImport, onCancelled);
  const { draftCount } = payrollImport;
  const drafts = { count: draftCount, total: formatVnNumber(draftCount, 0) };
  const errorId = form.reasonText ? `${reasonId}-error` : undefined;

  return (
    <PayrollConfirmDialog
      closeLabel={t('action.cancel.close')}
      confirmLabel={t('action.cancel.confirm')}
      isPending={form.isPending}
      note={t('action.fileOf', formatImportFile(payrollImport))}
      onClose={onClose}
      onConfirm={form.submit}
      pendingLabel={t('action.cancel.pending')}
      problem={form.problem}
      title={t('action.cancel.title', { month: formatSalaryMonth(payrollImport.salaryMonth) })}
      tone="destructive"
      consequences={[
        t('action.cancel.description'),
        ...(draftCount > 0 ? [t('action.cancel.drafts', drafts)] : []),
      ]}
    >
      <Field>
        <FieldLabel className={styles.required} htmlFor={reasonId}>
          {t('action.cancel.reason.label')}
        </FieldLabel>
        <LimitedInput
          aria-required
          aria-describedby={errorId}
          aria-invalid={Boolean(form.reasonText)}
          autoComplete="off"
          disabled={form.isPending}
          id={reasonId}
          maxLength={PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH}
          placeholder={t('action.cancel.reason.placeholder')}
          cutNote={t('common:input.cut', {
            field: t('action.cancel.reason.label'),
            max: formatVnNumber(PAYROLL_IMPORT_CANCEL_REASON_MAX_LENGTH, 0),
          })}
          {...form.reasonInput}
        />
        <FieldError id={errorId}>{form.reasonText}</FieldError>
      </Field>
    </PayrollConfirmDialog>
  );
};
