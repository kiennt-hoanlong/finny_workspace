import { useEffect, useId, useState } from 'react';

import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend } from '@/lib';
import { Button, Callout, cn } from '@mindra-ui';

import { formatFileSize, formatUpload } from '../attachment-format';
import { getPartnerErrorText } from '../partner-error-text';
import { usePartnerAttachmentForm } from '../use-partner-attachment-form';
import styles from './partner-attachment-edit-form.module.css';
import { PartnerFileDescriptionFields } from './partner-file-description-fields';

import type { IPartnerAttachment } from '@finny/shared';

interface IPartnerAttachmentEditFormProps {
  partnerId: string;
  attachment: IPartnerAttachment;
  onClose: () => void;
}

/**
 * A row of "Tệp đính kèm" being edited (FIN-21 UC-05 A3, Figma 3358:121589): the file stays as it is,
 * "Loại hồ sơ" and "Ghi chú" become boxes, with "Hủy" and "Lưu". A list read again meanwhile does not
 * change what the form was filled from.
 */
export const PartnerAttachmentEditForm = ({
  partnerId,
  attachment: current,
  onClose,
}: IPartnerAttachmentEditFormProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const id = useId();
  const [attachment] = useState(current);
  const { form, leaving, submit, isSaving, error } = usePartnerAttachmentForm({
    partnerId,
    attachment,
    onClose,
  });
  const { control, register, setFocus } = form;
  const chosenCategory = useWatch({ control, name: 'category' });
  const details = [formatFileSize(attachment.sizeBytes, t), formatUpload(attachment, t)];
  useFocusAfterSend(isSaving);

  // "Sửa" is gone from the row: the keyboard goes on from the first box.
  useEffect(() => setFocus('category'), [setFocus]);

  return (
    <>
      <form noValidate className={styles.form} onSubmit={submit}>
        <div className={styles.file}>
          <p className={cn(styles.name, 'mindra-text-sm-medium')}>{attachment.fileName}</p>
          <p className={cn(styles.details, 'mindra-text-xs-regular')}>{details.join(' · ')}</p>
        </div>
        <div className={styles.fields}>
          <PartnerFileDescriptionFields
            category={register('category')}
            chosenCategory={chosenCategory}
            id={id}
            isDisabled={isSaving}
            note={register('note')}
          />
        </div>
        <div className={styles.buttons}>
          <Button disabled={isSaving} onClick={leaving.requestClose} variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </div>
        {error ? (
          <Callout className={styles.notice} title={t('attachment.saveFailed')} tone="destructive">
            {getPartnerErrorText(error, 'editFile', t, tCommon)}
          </Callout>
        ) : null}
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
