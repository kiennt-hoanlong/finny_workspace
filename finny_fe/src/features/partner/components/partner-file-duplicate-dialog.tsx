import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { formatFileRecord } from '../attachment-format';
import styles from './partner-file-duplicate-dialog.module.css';

import type { IDuplicateQuestion } from '../use-add-partner-files';

/**
 * "Tệp đã có trong kho tệp" (FIN-21 UC-05 A2, Figma 1665:294722): the file kept already, when it was
 * uploaded and the records that hold it, among those the user may view. "Dùng tệp đã có" attaches
 * that one, "Vẫn tải lên" the copy; "Bỏ qua tệp này" and Esc neither, for a user who wonders why one
 * invoice would serve twice.
 */
export const PartnerFileDuplicateDialog = ({ duplicate, answer }: IDuplicateQuestion) => {
  const { t } = useTranslation('partner');
  const { fileName, uploadedAt, records } = duplicate;

  return (
    <Dialog open className={styles.dialog} onOpenChange={() => answer('skip')}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{t('attachment.duplicate.title')}</DialogTitle>
        <DialogDescription>
          {t('attachment.duplicate.description', {
            name: fileName,
            day: formatVnDate(new Date(uploadedAt)),
          })}
        </DialogDescription>
      </DialogHeader>
      {records.length > 0 ? (
        <div className={cn(styles.records, 'mindra-text-sm-regular')}>
          <p className={styles.label}>{t('attachment.duplicate.heldBy')}</p>
          <ul className={styles.list}>
            {records.map((record) => (
              <li key={record.id}>{formatFileRecord(record, t)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <DialogFooter className={styles.footer}>
        <Button onClick={() => answer('skip')} variant="ghost">
          {t('attachment.duplicate.skip')}
        </Button>
        <Button onClick={() => answer('upload')} variant="outline">
          {t('attachment.duplicate.upload')}
        </Button>
        <Button onClick={() => answer('reuse')}>{t('attachment.duplicate.reuse')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
