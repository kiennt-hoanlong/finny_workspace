import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, cn, Field, FieldError, FileTextIcon } from '@mindra-ui';

import { formatFileSize } from '../attachment-format';
import styles from './add-partner-files-dialog.module.css';
import { PartnerFileDescriptionFields } from './partner-file-description-fields';

import type { UseFormReturn } from 'react-hook-form';

import type { TAddPartnerFilesFormValues, TAddPartnerFilesInput } from '../schemas';

interface IPartnerFileDraftProps {
  form: UseFormReturn<TAddPartnerFilesFormValues, unknown, TAddPartnerFilesInput>;
  id: string;
  /** Its place in the list of the form. */
  place: number;
  file: File;
  /** Why it is never sent: too large, or the content of one before it. Nothing is asked of it. */
  unsentText: string | null;
  /** Why the last press did not attach it. */
  failureText: string | null;
  /** On its way now. */
  isOnItsWay: boolean;
  /** One of the files is. */
  isSending: boolean;
  onDrop: () => void;
}

/** A file of "Thêm tệp" (Figma 1665:294705): its name and size, "Bỏ", then what is said of it. */
export const PartnerFileDraft = ({
  form,
  id,
  place,
  file,
  unsentText,
  failureText,
  isOnItsWay,
  isSending,
  onDrop,
}: IPartnerFileDraftProps) => {
  const { t } = useTranslation('partner');
  const { control, register } = form;
  const chosenCategory = useWatch({ control, name: `files.${place}.category` });
  const problem = unsentText ?? failureText;

  return (
    <li className={styles.draft}>
      <Field data-invalid={problem !== null}>
        <span className="mindra-text-sm-medium">{t('attachment.add.file')}</span>
        <div className={cn(styles.box, problem !== null && styles.refused)}>
          <FileTextIcon />
          <span className={cn(styles.name, 'mindra-text-sm-regular')} title={file.name}>
            {t('attachment.fileAndSize', {
              name: file.name,
              size: formatFileSize(file.size, t),
            })}
          </span>
          <Button
            aria-label={t('attachment.add.dropOf', { name: file.name })}
            disabled={isSending}
            onClick={onDrop}
            size="sm"
            variant="ghost"
          >
            {t('attachment.add.drop')}
          </Button>
        </div>
        <FieldError>{problem}</FieldError>
        {isOnItsWay ? (
          <p className={cn(styles.sending, 'mindra-text-xs-regular')} role="status">
            {t('attachment.add.sending')}
          </p>
        ) : null}
      </Field>
      {unsentText === null ? (
        <PartnerFileDescriptionFields
          category={register(`files.${place}.category`)}
          chosenCategory={chosenCategory}
          id={id}
          isDisabled={isSending}
          note={register(`files.${place}.note`)}
        />
      ) : null}
    </li>
  );
};
