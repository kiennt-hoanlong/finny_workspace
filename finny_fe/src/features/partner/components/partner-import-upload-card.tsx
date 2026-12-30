import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { UploadReload } from '@/features/stored-file';
import { Button, cn, Field, FieldError, FieldLabel } from '@mindra-ui';

import { getPartnerImportLimits } from '../import-format';
import { PartnerImportFilePicker } from './partner-import-file-picker';
import styles from './partner-import-upload-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { TPartnerImportUpload } from '../use-partner-import-upload';

interface IPartnerImportUploadCardProps {
  /** The file chosen, how it is read and sent, and why the last one was refused. */
  upload: TPartnerImportUpload;
}

/**
 * "Tải tệp lên" of design 4.6. "Tải lên" reads the file in the browser; only a file that is the
 * template within the limits reaches the API, which then judges each row.
 */
export const PartnerImportUploadCard = ({ upload }: IPartnerImportUploadCardProps) => {
  const { t } = useTranslation('partner');
  const id = useId();
  const { file, choose, startOver, submit, problemText, isInvalid, isLost, isBusy } = upload;
  const limits = getPartnerImportLimits();

  return (
    <PartnerSectionCard note={t('import.upload.limit', limits)} title={t('import.upload.title')}>
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <Field className={styles.field}>
          <FieldLabel htmlFor={`${id}-file`}>{t('import.upload.field')}</FieldLabel>
          <PartnerImportFilePicker
            errorId={`${id}-error`}
            file={file}
            id={`${id}-file`}
            isDisabled={isBusy}
            isInvalid={isInvalid}
            onChoose={choose}
          />
          <FieldError id={`${id}-error`}>{problemText}</FieldError>
          {isLost ? <UploadReload inputId={`${id}-file`} onClear={startOver} /> : null}
        </Field>
        <Button className={styles.submit} disabled={isBusy} type="submit">
          {isBusy ? t('import.upload.submitting') : t('import.upload.submit')}
        </Button>
      </form>
      <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('import.upload.note')}</p>
    </PartnerSectionCard>
  );
};
