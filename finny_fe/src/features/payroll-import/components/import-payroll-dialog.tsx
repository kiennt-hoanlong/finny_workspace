import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { payrollImportPath } from '@/features/journal';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
} from '@mindra-ui';

import { useHoldEscape } from '../use-hold-escape';
import { useImportPayrollForm } from '../use-import-payroll-form';
import { usePayrollTemplateDownload } from '../use-payroll-template-download';
import styles from './import-payroll-dialog.module.css';
import { PayrollFileField } from './payroll-file-field';
import { PayrollFileIssues } from './payroll-file-issues';

import type { IAccountingCatchUpRange, IPayrollImport } from '@finny/shared';

interface IImportPayrollDialogProps {
  /** The months the company catches up on. */
  catchUp: IAccountingCatchUpRange;
  onClose: () => void;
  /** The file was taken in: the import it made, not posted yet. */
  onImported: (payrollImport: IPayrollImport) => void;
}

/**
 * Dialog "Nhập bảng lương" (design 4.16 bước 2 and 3, Figma 1476:309732; UC 4.16 bước 1 to 3):
 * 640px wide, a rule under the title, the month, the file, "Tải mẫu tệp", then "Hủy" and "Nhập".
 * It stays open while the file is sent, and on a refusal, which is told at the field it is about.
 */
export const ImportPayrollDialog = ({
  catchUp,
  onClose,
  onImported,
}: IImportPayrollDialogProps) => {
  const { t } = useTranslation('payrollImport');
  const id = useId();
  const monthId = `${id}-month`;
  const fileId = `${id}-file`;
  const form = useImportPayrollForm({ catchUp, onImported });
  const template = usePayrollTemplateDownload();
  useHoldEscape(form.isPending);

  const monthErrorId = form.monthText ? `${monthId}-error` : undefined;
  const fileErrorId = form.fileText ? `${fileId}-error` : undefined;
  const handleOpenChange = (): void => {
    if (!form.isPending) onClose();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('dialog.title')}</DialogTitle>
        <DialogDescription>{t('dialog.description')}</DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={form.submit}>
        <div className={styles.body}>
          {form.noticeText ? <Callout title={form.noticeText} tone="destructive" /> : null}
          <Field>
            <FieldLabel className={styles.required} htmlFor={monthId}>
              {t('dialog.month.label')}
            </FieldLabel>
            <Input
              aria-required
              aria-describedby={monthErrorId}
              aria-invalid={Boolean(form.monthText)}
              autoComplete="off"
              disabled={form.isPending}
              id={monthId}
              placeholder={t('dialog.month.placeholder')}
              {...form.monthInput}
            />
            <FieldError id={monthErrorId}>{form.monthText}</FieldError>
            {form.takenImportId ? (
              <Link
                className={cn(styles.link, 'mindra-text-sm-medium')}
                to={payrollImportPath(form.takenImportId)}
              >
                {t('dialog.month.openTaken')}
              </Link>
            ) : null}
          </Field>
          <Field>
            <FieldLabel className={styles.required} htmlFor={fileId}>
              {t('dialog.file.label')}
            </FieldLabel>
            <PayrollFileField
              errorId={fileErrorId}
              file={form.file}
              id={fileId}
              isDisabled={form.isPending}
              isInvalid={Boolean(form.fileText)}
              onChoose={form.chooseFile}
            />
            {form.fileText ? (
              <FieldError id={fileErrorId}>
                {form.fileText}
                <PayrollFileIssues issues={form.fileIssues} />
              </FieldError>
            ) : null}
          </Field>
          <div className={styles.template}>
            <Button
              disabled={template.isDownloading}
              onClick={template.download}
              size="sm"
              variant="link"
            >
              {t('dialog.template')}
            </Button>
            <FieldError>{template.errorText}</FieldError>
          </div>
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={form.isPending} onClick={onClose} variant="outline">
            {t('dialog.cancel')}
          </Button>
          <Button disabled={form.isPending || form.isMonthOutOfRange} type="submit">
            {form.isPending ? t('dialog.importing') : t('dialog.import')}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
};
