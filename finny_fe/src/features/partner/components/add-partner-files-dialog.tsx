import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { Button, Callout, ToastOutlet } from '@mindra-ui';

import { getFileFailureText, getUnsentFileText } from '../attachment-format';
import { getPartnerErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { isSendingLost } from '../send-partner-files';
import { useAddPartnerFiles } from '../use-add-partner-files';
import styles from './add-partner-files-dialog.module.css';
import { PartnerFileDraft } from './partner-file-draft';
import { PartnerFileDuplicateDialog } from './partner-file-duplicate-dialog';
import { PartnerFormDialogFrame } from './partner-form-dialog-frame';

import type { ChangeEvent } from 'react';

interface IAddPartnerFilesDialogProps {
  partnerId: string;
  onClose: () => void;
}

/**
 * "Thêm tệp" of a partner (FIN-21 UC-05, Figma 1665:294705): files of any kind, several at a time,
 * each with its "Loại hồ sơ" and "Ghi chú". What is wrong with a file stands under it and leaves the
 * others to go; what stops them all, a partner merged meanwhile say, stands above them. While the
 * store is found to have a file already, the question about it takes the place of the dialog.
 */
export const AddPartnerFilesDialog = ({ partnerId, onClose }: IAddPartnerFilesDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const adding = useAddPartnerFiles({ partnerId, onClose });
  const { form, fields, repeats, failures, refusal, isSending, question } = adding;
  const isLost = refusal !== null && isSendingLost(refusal);

  const handleChoose = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    adding.choose([...(input.files ?? [])]);
    // Choosing the same file again after "Bỏ" still counts as a choice.
    input.value = '';
  };
  const refusalText = isLost
    ? tCommon('error.connectionLost')
    : getPartnerErrorText(refusal, 'addFile', t, tCommon);
  const notice =
    refusal === null ? null : (
      <Callout title={refusalText} tone="destructive">
        {isLost ? (
          <Button disabled={isSending} size="sm" type="submit" variant="outline">
            {tCommon('error.reload')}
          </Button>
        ) : null}
      </Callout>
    );

  return (
    <>
      <PartnerFormDialogFrame
        isNarrow
        description={t('attachment.add.description')}
        isDirty={fields.length > 0}
        isOpen={question === null}
        isSaving={isSending}
        isSubmitDisabled={fields.length === 0 || isPartnerOutOfDate(refusal)}
        notice={notice}
        onClose={onClose}
        onSubmit={adding.submit}
        submitLabel={t('attachment.add.submit')}
        submittingLabel={t('attachment.add.submitting')}
        title={t('attachment.add.title')}
      >
        {fields.length > 0 ? (
          <ul className={styles.drafts}>
            {fields.map(({ id: key, file }, place) => (
              <PartnerFileDraft
                key={key}
                file={file}
                form={form}
                id={`${id}-${key}`}
                isOnItsWay={adding.sendingFile === file}
                isSending={isSending}
                onDrop={() => adding.drop(place)}
                place={place}
                unsentText={getUnsentFileText(file, repeats.get(file), t)}
                failureText={
                  failures.has(file) ? getFileFailureText(failures.get(file), file.name, t) : null
                }
              />
            ))}
          </ul>
        ) : null}
        <input
          ref={inputRef}
          hidden
          multiple
          aria-label={t('attachment.add.choose')}
          disabled={isSending}
          onChange={handleChoose}
          type="file"
        />
        <Button
          className={styles.choose}
          disabled={isSending}
          onClick={() => inputRef.current?.click()}
          variant="outline"
        >
          {t('attachment.add.choose')}
        </Button>
        {/* How many went through, over the dialog when it stays open for the others. */}
        <ToastOutlet />
      </PartnerFormDialogFrame>
      {question ? <PartnerFileDuplicateDialog {...question} /> : null}
    </>
  );
};
