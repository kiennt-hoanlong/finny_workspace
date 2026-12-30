import { EFileRecordKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { getReadError } from '@/lib';
import {
  Button,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
} from '@mindra-ui';

import { formatFileRecord } from '../attachment-format';
import { usePartnerAttachmentRecordsQuery } from '../use-partner-attachments';
import styles from './partner-file-records-dialog.module.css';

import type { IFileRecords, IPartnerAttachment } from '@finny/shared';

const FileRecordList = ({ records, hiddenCount }: IFileRecords) => {
  const { t } = useTranslation('partner');

  return (
    <ul className={cn(styles.list, 'mindra-text-sm-regular')}>
      {records.map((record) => (
        <li key={record.id}>
          {formatFileRecord(record, t)}
          {record.kind === EFileRecordKind.JournalEntry ? (
            <span className={styles.company}> · {record.companyName}</span>
          ) : null}
        </li>
      ))}
      {hiddenCount > 0 ? (
        <li className={styles.company}>{t('attachment.hiddenRecords', { total: hiddenCount })}</li>
      ) : null}
    </ul>
  );
};

interface IPartnerFileRecordsDialogProps {
  partnerId: string;
  attachment: Pick<IPartnerAttachment, 'id' | 'fileName' | 'recordCount'>;
  onClose: () => void;
}

/**
 * "Đang gắn với N bản ghi" pressed (FIN-21 UC-06 step 4, not drawn): the partners and the entries that
 * hold the file, those the user may not view only counted.
 */
export const PartnerFileRecordsDialog = ({
  partnerId,
  attachment: { id, fileName, recordCount },
  onClose,
}: IPartnerFileRecordsDialogProps) => {
  const { t } = useTranslation('partner');
  const getFailureText = useReadFailureText();
  const query = usePartnerAttachmentRecordsQuery({ partnerId, attachmentId: id });
  const error = getReadError(query);

  const handleRetry = (): void => {
    void query.refetch();
  };
  const reading = error ? (
    <ReadFailure describeError={getFailureText} error={error} onRetry={handleRetry} />
  ) : (
    <Skeleton aria-busy="true" className={styles.skeleton} />
  );

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('attachment.heldBy', { total: recordCount })}</DialogTitle>
        <DialogDescription className={styles.fileName}>{fileName}</DialogDescription>
      </DialogHeader>
      {query.data ? <FileRecordList {...query.data} /> : reading}
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
