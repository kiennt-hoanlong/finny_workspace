import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { FieldError } from '@mindra-ui';

import { AttachmentPicker } from '../pickers';
import { EntryCard } from './entry-card';
import styles from './entry-form.module.css';

import type { IAttachmentUploads } from '../pickers';

interface IAttachmentsCardProps {
  uploads: IAttachmentUploads;
  isReversal: boolean;
  /** "Lưu" was refused for want of a file of the basis (UC 4.5, 1i). */
  isBasisMissing: boolean;
}

/**
 * "Tệp đính kèm" of the entry form (Figma 736:290155). An entry may be saved without a file, marked
 * "Thiếu tệp"; a reversal may not: its files are the basis it was made on.
 */
export const AttachmentsCard = ({ uploads, isReversal, isBasisMissing }: IAttachmentsCardProps) => {
  const { t } = useTranslation('journal');
  const errorId = useId();

  return (
    <EntryCard title={t('entryForm.attachments.title')}>
      <div className={styles.attachments}>
        <AttachmentPicker
          buttonSide="end"
          errorId={isBasisMissing ? errorId : undefined}
          hint={isReversal ? undefined : t('entryForm.attachments.hint')}
          uploads={uploads}
        />
        {isBasisMissing ? (
          <FieldError id={errorId}>{t('entryForm.attachments.basisRequired')}</FieldError>
        ) : null}
      </div>
    </EntryCard>
  );
};
