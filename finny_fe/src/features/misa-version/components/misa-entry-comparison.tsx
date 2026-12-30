import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { EntryStatusBadge } from '@/features/journal-book';
import { formatVnDateTime } from '@/lib';
import { cn, sumBy } from '@mindra-ui';

import { compareEntryLines } from '../compare';
import { ComparedLinesTable } from './compared-lines-table';
import { ComparisonInfoCard } from './comparison-info-card';
import styles from './comparison.module.css';
import { VersionCard } from './version-card';

import type { IJournalEntry } from '@finny/shared';

const isBalanced = ({ lines }: Pick<IJournalEntry, 'lines'>): boolean =>
  sumBy(lines, ({ debit }) => debit) === sumBy(lines, ({ credit }) => credit);

/** An original taken off the books has nothing left to compare: who cancelled it, when and why. */
const CancelledOriginal = ({ original }: { original: IJournalEntry }) => {
  const { t } = useTranslation('misaVersion');
  const { status, cancelledBy, cancelledAt, cancelReason } = original;
  return (
    <div className={styles.cancelled}>
      <EntryStatusBadge status={status} />
      <ul className={cn(styles.facts, 'mindra-text-xs-regular')}>
        <li>{t('compare.cancelledBy', { name: cancelledBy?.name })}</li>
        {cancelledAt ? (
          <li>{t('compare.cancelledAt', { at: formatVnDateTime(new Date(cancelledAt)) })}</li>
        ) : null}
        <li>{t('compare.cancelReason', { reason: cancelReason })}</li>
      </ul>
    </div>
  );
};

interface IMisaEntryComparisonProps {
  original: IJournalEntry;
  /** The entry as the MISA version has it. */
  misa: IJournalEntry;
  /** The id of the line of the MISA version a trace came for. */
  tracedLineId: string | null;
}

/**
 * The two versions of an entry side by side, the lines that differ marked on both (UC 4.20 bước 2;
 * Figma 1680:304638): the original as it is now, and the copy edited before it changed.
 */
export const MisaEntryComparison = ({
  original,
  misa,
  tracedLineId,
}: IMisaEntryComparisonProps) => {
  const { t } = useTranslation(['misaVersion', 'journalBook']);
  const isCancelled = original.status === EJournalEntryStatus.Cancelled;
  const differences = compareEntryLines(isCancelled ? [] : original.lines, misa.lines);
  const noteOf = (entry: IJournalEntry): string | null =>
    isBalanced(entry) ? t('journalBook:entry.lines.balanced') : null;

  return (
    <>
      <ComparisonInfoCard misa={misa} original={original} />
      <div className={styles.versions}>
        <VersionCard
          note={isCancelled ? null : noteOf(original)}
          title={t('journalBook:version.value.ORIGINAL')}
        >
          {isCancelled ? (
            <CancelledOriginal original={original} />
          ) : (
            <ComparedLinesTable {...differences} lines={original.lines} />
          )}
        </VersionCard>
        <VersionCard note={noteOf(misa)} title={t('compare.misaTitle')}>
          <ComparedLinesTable {...differences} lines={misa.lines} tracedLineId={tracedLineId} />
        </VersionCard>
      </div>
    </>
  );
};
