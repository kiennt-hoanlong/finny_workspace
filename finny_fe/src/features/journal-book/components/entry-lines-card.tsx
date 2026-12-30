import { EJournalEntryStatus, sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Card, cn } from '@mindra-ui';

import styles from './book-card.module.css';
import { EntryLinesTable } from './entry-lines-table';

import type { TFunction } from 'i18next';

import type { IEntrySlotProps } from './entry-detail-slots';

interface IEntryLinesCardProps extends IEntrySlotProps {
  markedLineId?: string | null;
  /** The lines a posting was refused for. */
  refusedLineNos?: readonly number[];
  /** `entry` is the one of the MISA version, which a reversed entry may be edited in. */
  isMisaVersion?: boolean;
}

/** The note at the right of the header, as each frame of the design words it. */
const linesNote = (
  { entry, isMisaVersion = false }: Pick<IEntryLinesCardProps, 'entry' | 'isMisaVersion'>,
  t: TFunction<'journalBook'>,
): string | null => {
  if (entry.status === EJournalEntryStatus.Cancelled) return t('entry.lines.readOnly');
  if (entry.status === EJournalEntryStatus.Reversed && !isMisaVersion) return t('entry.lines.kept');
  const difference = sumDong(entry.lines.map(({ debit, credit }) => debit - credit));
  return difference === 0n ? t('entry.lines.balanced') : null;
};

/** "Các dòng Nợ Có" of the page of an entry (Figma 1475:262667). */
export const EntryLinesCard = ({
  entry,
  markedLineId,
  refusedLineNos,
  isMisaVersion,
}: IEntryLinesCardProps) => {
  const { t } = useTranslation('journalBook');
  const note = linesNote({ entry, isMisaVersion }, t);

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')}>{t('entry.lines.title')}</h2>
        {note ? <p className={cn(styles.summary, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      <EntryLinesTable
        currencyCode={entry.currencyCode}
        importOrigin={isMisaVersion ? null : entry.entryImport}
        lines={entry.lines}
        markedLineId={markedLineId}
        refusedLineNos={refusedLineNos}
      />
    </Card>
  );
};
