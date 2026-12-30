import { ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import { EntryStatusBadge } from './entry-status-badge';

import type { EJournalEntryStatus } from '@finny/shared';

import type { IEntrySlotProps } from './entry-detail-slots';

/** Statuses on which a missing file is worth a mark: a draft says it on its form instead. */
const MARKS_MISSING_FILE: readonly EJournalEntryStatus[] = ON_BOOK_ENTRY_STATUSES;

/** "Thiếu tệp" (Figma 4.9 bước 5), as the server works it out, on the page of either version. */
export const MissingFileBadge = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const lacksFile =
    MARKS_MISSING_FILE.includes(entry.status) && entry.missingAttachmentReasons.length > 0;

  return lacksFile ? <Badge variant="warning">{t('entry.missingAttachment')}</Badge> : null;
};

/**
 * The marks after the title of an entry: its status, "Thiếu tệp" and "Cần xuất lại" (Figma 4.5), as
 * the server works them out.
 */
export const EntryBadges = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');

  return (
    <>
      <EntryStatusBadge status={entry.status} />
      <MissingFileBadge entry={entry} />
      {entry.needsMisaReexport ? <Badge variant="warning">{t('entry.needsReexport')}</Badge> : null}
    </>
  );
};
