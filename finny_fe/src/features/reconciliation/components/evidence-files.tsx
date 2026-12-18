import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob } from '@/lib';
import { Button, cn } from '@mindra-ui';

import { useDiscrepancyAttachmentMutation } from '../hooks';
import styles from './reconciliation.module.css';

import type { IDiscrepancyAttachment } from '@finny/shared';

interface IEvidenceFilesProps {
  /** The line the files were attached to when it was marked. */
  discrepancyId: string;
  attachments: IDiscrepancyAttachment[];
}

/**
 * The evidence files of a line that was marked (Figma 4.13 bước 6): each name saves its file. A
 * file is read when it is asked for, never ahead.
 */
export const EvidenceFiles = ({ discrepancyId, attachments }: IEvidenceFilesProps) => {
  const { t } = useTranslation(['reconciliation', 'common']);
  const download = useDiscrepancyAttachmentMutation();
  const save = ({ id, fileName }: IDiscrepancyAttachment): void => {
    download.mutate(
      { discrepancyId, attachmentId: id },
      { onSuccess: (blob) => saveBlob(blob, fileName) },
    );
  };

  return (
    <>
      <ul className={styles.files}>
        {attachments.map((file) => (
          <li key={file.id}>
            <Button
              aria-label={t('result.download', { name: file.fileName })}
              className={styles.fileName}
              disabled={download.isPending}
              onClick={() => save(file)}
              size="sm"
              variant="link"
            >
              {file.fileName}
            </Button>
          </li>
        ))}
      </ul>
      {download.error ? (
        <p className={cn(styles.fileError, 'mindra-text-sm-regular')} role="alert">
          {t(`common:${getErrorTextKey(download.error)}`)}
        </p>
      ) : null}
    </>
  );
};
