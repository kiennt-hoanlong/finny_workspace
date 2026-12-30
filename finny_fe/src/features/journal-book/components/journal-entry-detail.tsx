import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonth, payrollImportPath, useRefusedPlaces } from '@/features/journal';

import { useJournalEntryParams } from '../use-journal-entry-params';
import { BookPageHeader } from './book-page-header';
import { EntryAttachmentsCard } from './entry-attachments-card';
import { EntryBadges } from './entry-badges';
import { EntryBanners } from './entry-banners';
import { EntryCashFlowCard } from './entry-cash-flow-card';
import { EntryDetailActions } from './entry-detail-actions';
import { EntryHistoryLine } from './entry-history-line';
import { EntryInfoCard } from './entry-info-card';
import { EntryLinesCard } from './entry-lines-card';
import { EntryRelatedCard } from './entry-related-card';
import styles from './journal-entry-detail.module.css';
import { slotKey } from './slot-key';

import type { IEntryDetailSlots, IEntrySlotProps } from './entry-detail-slots';

interface IJournalEntryDetailProps extends IEntrySlotProps {
  /** What the other flows add; see `IEntryDetailSlots`. */
  slots?: IEntryDetailSlots;
}

/**
 * The page of one entry, in every status (FIN-13 UC 4.7 bước 9; Figma 1475:262667 and the frames
 * of 4.5, 4.9): its cards in the order of D10, and the places the other flows plug into.
 */
export const JournalEntryDetail = ({ entry, slots = {} }: IJournalEntryDetailProps) => {
  const { t } = useTranslation('journalBook');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [{ line }] = useJournalEntryParams();
  const refused = useRefusedPlaces(entry);
  const { banners = [], revisions: Revisions } = slots;
  // An entry of a payroll import sits under it (Figma of 4.16): its month, and the way back to it.
  const { payrollImport } = entry;
  const holder = payrollImport
    ? {
        section: t('entry.payrollImport', { month: formatMonth(payrollImport.salaryMonth) }),
        sectionPath: payrollImportPath(payrollImport.id),
      }
    : { section: t('entry.breadcrumb') };
  // A draft has no number yet: its title and line say so, as its design draws them.
  const title = entry.entryNumber
    ? t('entry.heading', { number: entry.entryNumber, description: entry.description })
    : t('entry.draftHeading', { description: entry.description });
  const subtitle = entry.entryNumber ? company : t('entry.draftSubtitle', { company });

  return (
    <article className={styles.page}>
      <BookPageHeader
        actions={<EntryDetailActions actions={slots.actions} entry={entry} />}
        badges={<EntryBadges entry={entry} />}
        subtitle={subtitle}
        title={title}
        {...holder}
      />
      <EntryBanners entry={entry} />
      {banners.map((Banner) => (
        <Banner key={slotKey(Banner)} entry={entry} />
      ))}
      <EntryInfoCard entry={entry} refusedFields={refused.fields} />
      <EntryLinesCard entry={entry} markedLineId={line} refusedLineNos={refused.lineNos} />
      <EntryAttachmentsCard actions={slots.attachmentActions} entry={entry} />
      <EntryRelatedCard entry={entry} />
      <EntryCashFlowCard actions={slots.cashFlowActions} entry={entry} />
      {Revisions ? <Revisions entry={entry} /> : null}
      <EntryHistoryLine entryId={entry.id} />
    </article>
  );
};
