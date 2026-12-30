import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { payrollImportPath, showOnScreen } from '@/features/journal';
import { WorkbookFileBox } from '@/features/stored-file';
import { reopenFileBox, useFocusAfterSend } from '@/lib';
import {
  Button,
  Callout,
  cn,
  DialogFooter,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@mindra-ui';

import { useImportPayrollForm } from '../use-import-payroll-form';
import { usePayrollTemplateDownload } from '../use-payroll-template-download';
import styles from './import-payroll-dialog.module.css';
import { PayrollAccountFields } from './payroll-account-fields';

import type { SyntheticEvent } from 'react';

import type { IImportPayrollFormOptions } from '../use-import-payroll-form';

interface IImportPayrollFormProps extends IImportPayrollFormOptions {
  /** "Hủy". Never while the file is sent. */
  onCancel: () => void;
}

/**
 * The boxes of "Nhập bảng lương" (design 4.16 bước 2 and 1b): the month, the file, "Tải mẫu tệp",
 * the eight accounts, then "Hủy" and "Nhập". What was refused is told at the box it is about. A file
 * that did not get through is chosen again: "Nhập" is "Tải lại" until it is.
 */
export const ImportPayrollForm = ({ onCancel, ...options }: IImportPayrollFormProps) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const id = useId();
  const monthId = `${id}-month`;
  const fileId = `${id}-file`;
  const form = useImportPayrollForm(options);
  const template = usePayrollTemplateDownload();
  useFocusAfterSend(form.isPending);

  const monthErrorId = form.monthText ? `${monthId}-error` : undefined;
  const fileErrorId = form.fileText ? `${fileId}-error` : undefined;
  const handleSubmit = (event: SyntheticEvent<HTMLFormElement>): void => {
    if (form.isLost) {
      event.preventDefault();
      reopenFileBox(fileId, form.clearFile);
      return;
    }
    void form.submit(event);
  };
  const getSubmitText = (): string => {
    if (form.isPending) return t('payrollImport:dialog.importing');
    return form.isLost ? t('common:error.reload') : t('payrollImport:dialog.import');
  };

  return (
    <form noValidate onSubmit={handleSubmit}>
      <div className={styles.body}>
        <Field>
          <FieldLabel className={styles.required} htmlFor={monthId}>
            {t('payrollImport:dialog.month.label')}
          </FieldLabel>
          <Input
            aria-required
            aria-describedby={monthErrorId}
            aria-invalid={Boolean(form.monthText)}
            autoComplete="off"
            disabled={form.isPending}
            id={monthId}
            placeholder={t('payrollImport:dialog.month.placeholder')}
            {...form.monthInput}
          />
          <FieldError ref={showOnScreen} id={monthErrorId}>
            {form.monthText}
          </FieldError>
          {form.takenImportId ? (
            <Link
              className={cn(styles.link, 'mindra-text-sm-medium')}
              to={payrollImportPath(form.takenImportId)}
            >
              {t('payrollImport:dialog.month.openTaken')}
            </Link>
          ) : null}
        </Field>
        <Field>
          <FieldLabel className={styles.required} htmlFor={fileId}>
            {t('payrollImport:dialog.file.label')}
          </FieldLabel>
          <WorkbookFileBox
            errorId={fileErrorId}
            file={form.file}
            id={fileId}
            isDisabled={form.isPending}
            isInvalid={Boolean(form.fileText)}
            onChoose={form.chooseFile}
            placeholder={t('payrollImport:dialog.file.choose')}
          />
          <FieldError ref={showOnScreen} id={fileErrorId}>
            {form.fileText}
          </FieldError>
        </Field>
        <div className={styles.template}>
          <Button
            disabled={template.isDownloading}
            onClick={template.download}
            size="sm"
            variant="link"
          >
            {t('payrollImport:dialog.template')}
          </Button>
          <FieldError>{template.errorText}</FieldError>
        </div>
        <PayrollAccountFields
          control={form.control}
          id={id}
          isDisabled={form.isPending}
          onChange={form.dropRefusal}
          textOf={form.accountTextOf}
        />
        {form.noticeText ? (
          <Callout ref={showOnScreen} title={form.noticeText} tone="destructive" />
        ) : null}
      </div>
      <DialogFooter className={styles.footer}>
        <Button disabled={form.isPending} onClick={onCancel} variant="outline">
          {t('payrollImport:dialog.cancel')}
        </Button>
        <Button disabled={form.isPending || form.isMonthOutOfRange} type="submit">
          {getSubmitText()}
        </Button>
      </DialogFooter>
    </form>
  );
};
