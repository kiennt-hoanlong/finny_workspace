import { useId, useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { UploadReload } from '@/features/stored-file';
import { Button, cn } from '@mindra-ui';

import styles from './attachment-picker.module.css';

import type { ChangeEvent, ReactNode } from 'react';

import type { IAttachmentUploads } from './use-attachment-uploads';

interface IAttachmentPickerProps {
  /** What `useAttachmentUploads` gave: the screen reads its `files` when it saves. */
  uploads: IAttachmentUploads;
  /** Said beside the button, e.g. "Tệp bằng chứng, tối đa 5 tệp, mỗi tệp 20 MB". */
  hint?: ReactNode;
  /** `end`: the hint first and the button at the far edge, as the card of the entry form. */
  buttonSide?: 'start' | 'end';
  /** The id of what the screen says is wrong with the files, read out with the button. */
  errorId?: string;
  isDisabled?: boolean;
  className?: string;
}

/**
 * "Chọn tệp" with the files chosen under it, each with "Bỏ tệp" (Figma 4.13 "Xử lý chênh lệch",
 * 4.2 "Tệp đính kèm"). Several files are taken at once, of the kinds `useAttachmentUploads` was told
 * of. What could not be taken is said under the list; after a lost connection "Tải lại" opens the
 * choice of files again (MSG-CHUNG-35).
 */
export const AttachmentPicker = ({
  uploads,
  hint,
  buttonSide = 'start',
  errorId,
  isDisabled = false,
  className,
}: IAttachmentPickerProps) => {
  const { t } = useTranslation('journal');
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const chooseRef = useRef<HTMLButtonElement>(null);
  const { files, uploading, problems } = uploads;

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    const input = event.currentTarget;
    uploads.choose([...(input.files ?? [])]);
    // Choosing the same file again after "Bỏ tệp" still counts as a choice.
    input.value = '';
  };

  const handleReload = (): void => {
    uploads.dismissProblems();
    // "Tải lại" goes, and the box of the files is hidden: the keyboard goes on from "Chọn tệp".
    chooseRef.current?.focus();
  };

  return (
    <div className={cn(styles.picker, className)}>
      <div className={cn(styles.head, buttonSide === 'end' && styles.buttonEnd)}>
        <input
          ref={inputRef}
          hidden
          multiple
          aria-label={t('pickers.attachment.choose')}
          disabled={isDisabled}
          id={inputId}
          onChange={handleChange}
          type="file"
        />
        <Button
          ref={chooseRef}
          aria-describedby={errorId}
          disabled={isDisabled}
          onClick={() => inputRef.current?.click()}
          variant="outline"
        >
          {t('pickers.attachment.choose')}
        </Button>
        {hint ? <span className={cn(styles.hint, 'mindra-text-sm-regular')}>{hint}</span> : null}
      </div>
      {files.length + uploading.length > 0 ? (
        <ul className={styles.list}>
          {files.map((file) => (
            <li key={file.storedFileId} className={styles.file}>
              <span className={cn(styles.name, 'mindra-text-sm-regular')}>{file.fileName}</span>
              <Button
                aria-label={t('pickers.attachment.removeFile', { name: file.fileName })}
                disabled={isDisabled}
                onClick={() => uploads.remove(file.storedFileId)}
                size="sm"
                variant="ghost"
              >
                {t('pickers.attachment.remove')}
              </Button>
              {file.duplicateOf ? (
                <span className={cn(styles.duplicate, 'mindra-text-xs-regular')}>
                  {t('pickers.attachment.duplicate', { name: file.duplicateOf.fileName })}
                </span>
              ) : null}
            </li>
          ))}
          {uploading.map(({ key, fileName }) => (
            <li key={key} className={styles.file}>
              <span className={cn(styles.name, 'mindra-text-sm-regular')}>{fileName}</span>
              <span className={cn(styles.uploading, 'mindra-text-sm-regular')} role="status">
                {t('pickers.attachment.uploading')}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {problems.map((problem) => (
        <p key={problem} className={cn(styles.problem, 'mindra-text-sm-regular')} role="alert">
          {problem}
        </p>
      ))}
      {uploads.isConnectionLost ? <UploadReload inputId={inputId} onClear={handleReload} /> : null}
    </div>
  );
};
