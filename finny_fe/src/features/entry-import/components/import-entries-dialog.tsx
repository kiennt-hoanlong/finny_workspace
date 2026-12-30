import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { useHoldEscape } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
} from '@mindra-ui';

import { useEntryTemplateDownload } from '../use-entry-template-download';
import { useImportEntriesForm } from '../use-import-entries-form';
import { EntryFileField } from './entry-file-field';
import styles from './import-entries-dialog.module.css';

import type { IEntryImportCheckRef } from '@finny/shared';

interface IImportEntriesDialogProps {
  onClose: () => void;
  /** The file was kept: the check to go on with. */
  onChecked: (check: IEntryImportCheckRef) => void;
}

/**
 * Dialog "Nhập bút toán" (design 4.17 bước 2; UC 4.17 bước 1 and 2): 640px wide, a rule under the
 * title, the file, "Tải mẫu tệp", then "Hủy" and "Nhập". It stays open while the file is sent, and
 * on a refusal, which is told under the file.
 */
export const ImportEntriesDialog = ({ onClose, onChecked }: IImportEntriesDialogProps) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useImportEntriesForm(onChecked);
  const template = useEntryTemplateDownload();
  useHoldEscape(form.isPending);

  const errorId = form.errorText ? `${fileId}-error` : undefined;
  const handleOpenChange = (): void => {
    if (!form.isPending) onClose();
  };
  // The file box opens again, as `UploadReload` does: a file is never sent again on its own.
  const handleReload = (): void => {
    form.startOver();
    fileInput.current?.focus();
    fileInput.current?.click();
  };

  return (
    <Dialog open className={styles.dialog} onOpenChange={handleOpenChange}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('entryImport:dialog.title')}</DialogTitle>
        <DialogDescription>{t('entryImport:dialog.description')}</DialogDescription>
      </DialogHeader>
      <form noValidate onSubmit={form.submit}>
        <div className={styles.body}>
          <Field>
            <FieldLabel className={styles.required} htmlFor={fileId}>
              {t('entryImport:dialog.file.label')}
            </FieldLabel>
            <EntryFileField
              errorId={errorId}
              file={form.file}
              id={fileId}
              inputRef={fileInput}
              isDisabled={form.isPending}
              onChoose={form.chooseFile}
            />
            <FieldError id={errorId}>{form.errorText}</FieldError>
          </Field>
          <div className={styles.template}>
            <Button
              disabled={template.isDownloading}
              onClick={template.download}
              size="sm"
              variant="link"
            >
              {t('entryImport:dialog.template')}
            </Button>
            <FieldError>{template.errorText}</FieldError>
          </div>
        </div>
        <DialogFooter className={styles.footer}>
          <Button disabled={form.isPending} onClick={onClose} variant="outline">
            {t('entryImport:dialog.cancel')}
          </Button>
          {/* Two buttons, not one that changes: the press on one must not submit as the other. */}
          {form.isConnectionLost ? (
            <Button key="reload" onClick={handleReload}>
              {t('common:error.reload')}
            </Button>
          ) : (
            <Button key="import" disabled={form.isPending} type="submit">
              {form.isPending ? t('entryImport:dialog.importing') : t('entryImport:dialog.import')}
            </Button>
          )}
        </DialogFooter>
      </form>
    </Dialog>
  );
};
