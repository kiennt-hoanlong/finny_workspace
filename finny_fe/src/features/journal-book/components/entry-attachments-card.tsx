import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Card, cn } from '@mindra-ui';

import bookStyles from './book-card.module.css';
import { EntryAttachmentRow } from './entry-attachment-row';
import styles from './entry-attachments-card.module.css';

import type { TFunction } from 'i18next';
import type { ComponentType } from 'react';

import type { IEntrySlotProps } from './entry-detail-slots';

/** The count of the files, or, on an entry that lacks one the rules ask for, why it should have. */
const attachmentsNote = (
  entry: IEntrySlotProps['entry'],
  t: TFunction<'journalBook'>,
): string | null => {
  if (entry.attachments.length > 0) {
    return t('entry.attachments.count', { total: entry.attachments.length });
  }
  // A draft says it on its form, where the file is to be added.
  if (entry.status === EJournalEntryStatus.Draft) return null;
  const reasons = entry.missingAttachmentReasons.map((reason) =>
    t(`entry.attachments.reason.${reason}`),
  );
  return reasons.length > 0 ? reasons.join('; ') : null;
};

interface IEntryAttachmentsCardProps extends IEntrySlotProps {
  /** "Đính kèm tệp" of UF-2. */
  actions?: ComponentType<IEntrySlotProps>;
  /** `entry` is the one of the MISA version: its files are opened there. */
  isMisaVersion?: boolean;
}

/** "Tệp đính kèm" of the page of an entry (Figma 736:291821, 4.9 bước 4 and 5). */
export const EntryAttachmentsCard = ({
  entry,
  actions: Actions,
  isMisaVersion = false,
}: IEntryAttachmentsCardProps) => {
  const { t } = useTranslation('journalBook');
  const note = attachmentsNote(entry, t);

  return (
    <Card className={bookStyles.card}>
      <div className={bookStyles.header}>
        <h2 className={cn(bookStyles.title, 'mindra-text-base-semibold')}>
          {t('entry.attachments.title')}
        </h2>
        {note ? <p className={cn(bookStyles.summary, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      <div className={styles.body}>
        {entry.attachments.length > 0 ? (
          <ul className={styles.list}>
            {entry.attachments.map((attachment) => (
              <EntryAttachmentRow
                key={attachment.id}
                attachment={attachment}
                entryId={entry.id}
                isMisaVersion={isMisaVersion}
              />
            ))}
          </ul>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {t('entry.attachments.empty')}
          </p>
        )}
        {Actions ? (
          <div className={styles.actions}>
            <Actions entry={entry} />
          </div>
        ) : null}
      </div>
    </Card>
  );
};
