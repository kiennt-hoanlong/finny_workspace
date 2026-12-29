import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Card, cn } from '@mindra-ui';

import styles from './book-card.module.css';
import { EntryLinesTable } from './entry-lines-table';

import type { TFunction } from 'i18next';

import type { IEntrySlotProps } from './entry-detail-slots';

/** The note at the right of the header, as each frame of the design words it. */
const linesNote = (entry: IEntrySlotProps['entry'], t: TFunction<'journalBook'>): string | null => {
  if (entry.status === EJournalEntryStatus.Cancelled) return t('entry.lines.readOnly');
  if (entry.status === EJournalEntryStatus.Reversed) return t('entry.lines.kept');
  const debit = entry.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = entry.lines.reduce((sum, line) => sum + line.credit, 0);
  return debit === credit ? t('entry.lines.balanced') : null;
};

interface IEntryLinesCardProps extends IEntrySlotProps {
  markedLineId?: string | null;
}

/** "Các dòng Nợ Có" of the page of an entry (Figma 1475:262667). */
export const EntryLinesCard = ({ entry, markedLineId }: IEntryLinesCardProps) => {
  const { t } = useTranslation('journalBook');
  const note = linesNote(entry, t);

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>{t('entry.lines.title')}</h2>
        {note ? <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      <EntryLinesTable
        currencyCode={entry.currencyCode}
        lines={entry.lines}
        markedLineId={markedLineId}
      />
    </Card>
  );
};
