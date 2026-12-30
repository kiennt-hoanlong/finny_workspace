import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { WorkbookFileBox } from '@/features/stored-file';
import { reopenFileBox, useFocusAfterSend, useHoldEscape } from '@/lib';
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
 * on a refusal, which is told under the file. A file that did not get through is chosen again:
 * "Nhập" is "Tải lại" until it is. A chosen file is asked about before it is lost.
 */
export const ImportEntriesDialog = ({ onClose, onChecked }: IImportEntriesDialogProps) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const fileId = useId();
  const form = useImportEntriesForm({ onClose, onChecked });
  const template = useEntryTemplateDownload();
  useHoldEscape(form.isPending);
  useFocusAfterSend(form.isPending);

  const errorId = form.errorText ? `${fileId}-error` : undefined;
  const handleOpenChange = (): void => {
    if (!form.isPending) form.requestClose();
  };

  return (
    <>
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
              <WorkbookFileBox
                errorId={errorId}
                file={form.file}
                id={fileId}
                isDisabled={form.isPending}
                isInvalid={Boolean(form.errorText)}
                onChoose={form.chooseFile}
                placeholder={t('entryImport:dialog.file.choose')}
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
            <Button disabled={form.isPending} onClick={form.requestClose} variant="outline">
              {t('entryImport:dialog.cancel')}
            </Button>
            {/* Two buttons, not one that changes: the press on one must not submit as the other. */}
            {form.isConnectionLost ? (
              <Button key="reload" onClick={() => reopenFileBox(fileId, form.startOver)}>
                {t('common:error.reload')}
              </Button>
            ) : (
              <Button key="import" disabled={form.isPending} type="submit">
                {form.isPending
                  ? t('entryImport:dialog.importing')
                  : t('entryImport:dialog.import')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...form.leaveQuestion} />
    </>
  );
};
