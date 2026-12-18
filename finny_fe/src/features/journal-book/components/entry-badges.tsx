import { EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Badge } from '@mindra-ui';

import { EntryStatusBadge } from './entry-status-badge';

import type { IEntrySlotProps } from './entry-detail-slots';

/** Statuses on which a missing file is worth a mark: a draft says it on its form instead. */
const MARKS_MISSING_FILE: readonly EJournalEntryStatus[] = [
  EJournalEntryStatus.Posted,
  EJournalEntryStatus.Reversed,
];

/**
 * The marks after the title of an entry: its status, "Thiếu tệp" (Figma 4.9 bước 5) and "Cần xuất
 * lại" (Figma 4.5), as the server works them out.
 */
export const EntryBadges = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const lacksFile =
    MARKS_MISSING_FILE.includes(entry.status) && entry.missingAttachmentReasons.length > 0;

  return (
    <>
      <EntryStatusBadge status={entry.status} />
      {lacksFile ? <Badge variant="warning">{t('entry.missingAttachment')}</Badge> : null}
      {entry.needsMisaReexport ? <Badge variant="warning">{t('entry.needsReexport')}</Badge> : null}
    </>
  );
};
