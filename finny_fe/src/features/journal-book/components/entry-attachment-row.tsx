import { useTranslation } from 'react-i18next';

import { useDownloadJournalAttachmentMutation } from '@/features/journal';
import { toFileSize } from '@/features/stored-file';
import { getErrorTextKey, showBlob } from '@/lib';
import { Button, cn, useToast } from '@mindra-ui';

import styles from './entry-attachments-card.module.css';

import type { IJournalAttachment } from '@finny/shared';

interface IEntryAttachmentRowProps {
  entryId: string;
  attachment: IJournalAttachment;
  isMisaVersion: boolean;
}

/** One file of an entry: its name and size, and "Xem", which opens it in a new tab. */
export const EntryAttachmentRow = ({
  entryId,
  attachment,
  isMisaVersion,
}: IEntryAttachmentRowProps) => {
  const { t } = useTranslation(['journalBook', 'common']);
  const { showToast } = useToast();
  const { mutate, isPending } = useDownloadJournalAttachmentMutation();
  const { size, unit } = toFileSize(attachment.byteSize);

  // The tab opens with the click: one opened once the file is here would be blocked.
  const handleView = (): void => {
    const tab = window.open('', '_blank');
    mutate(
      { entryId, attachmentId: attachment.id, isMisaVersion },
      {
        onSuccess: (file) => showBlob(file, attachment.fileName, tab),
        onError: (error) => {
          tab?.close();
          showToast(t(getErrorTextKey(error), { ns: 'common' }), 'destructive');
        },
      },
    );
  };

  return (
    <li className={styles.item}>
      <span className={cn(styles.file, 'mindra-text-sm-regular')}>
        {t('entry.attachments.file', {
          name: attachment.fileName,
          size: t(`entry.attachments.${unit}`, { size }),
        })}
      </span>
      <Button
        aria-label={t('entry.attachments.viewFile', { name: attachment.fileName })}
        disabled={isPending}
        onClick={handleView}
      >
        {t('entry.attachments.view')}
      </Button>
    </li>
  );
};
