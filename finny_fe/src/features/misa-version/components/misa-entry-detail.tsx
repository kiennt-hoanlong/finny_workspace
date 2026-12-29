import { EntryRevisionsCard } from '@/features/journal-amend';
import {
  EntryAttachmentsCard,
  EntryBanners,
  EntryInfoCard,
  EntryLinesCard,
  EntryRelatedCard,
  useJournalEntryParams,
} from '@/features/journal-book';

import { MisaEntryActions } from './misa-entry-actions';
import { MisaEntryComparison } from './misa-entry-comparison';
import styles from './misa-entry-detail.module.css';
import { MisaEntryHeader } from './misa-entry-header';
import { MisaEntryHistory } from './misa-entry-history';

import type { IJournalEntryDetail, IMisaEntryDetail } from '@finny/shared';

interface IMisaEntryCardsProps {
  entry: IJournalEntryDetail;
  markedLineId: string | null;
}

/** The cards of the original's page, but for the cash flow: only the original has one. */
const MisaEntryCards = ({ entry, markedLineId }: IMisaEntryCardsProps) => (
  <>
    <EntryBanners isMisaVersion entry={entry} />
    <EntryInfoCard entry={entry} />
    <EntryLinesCard isMisaVersion entry={entry} markedLineId={markedLineId} />
    <EntryAttachmentsCard isMisaVersion entry={entry} />
    <EntryRelatedCard isMisaVersion entry={entry} />
    <EntryRevisionsCard entry={entry} />
    <MisaEntryHistory entryId={entry.id} />
  </>
);

/**
 * The page of an entry in the MISA version of the books (UC 4.18 bước 2; Figma 1680:304636). One
 * whose original changed after it was edited there shows the two side by side instead (UC 4.20).
 * Either brings out the line a trace came for (UC 4.9 bước 3).
 */
export const MisaEntryDetail = ({ detail }: { detail: IMisaEntryDetail }) => {
  const { entry, original } = detail;
  const [{ line }] = useJournalEntryParams();

  return (
    <article className={styles.page}>
      <MisaEntryHeader actions={<MisaEntryActions detail={detail} />} detail={detail} />
      {original ? (
        <MisaEntryComparison misa={entry} original={original} tracedLineId={line} />
      ) : (
        <MisaEntryCards entry={entry} markedLineId={line} />
      )}
    </article>
  );
};
