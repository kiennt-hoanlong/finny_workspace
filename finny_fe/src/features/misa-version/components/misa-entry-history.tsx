import { useTranslation } from 'react-i18next';

import { EntryHistoryNote, useJournalEntryHistoryQuery } from '@/features/journal-book';

import { useMisaEntryHistoryQuery } from '../hooks';

/**
 * "Lịch sử thay đổi" of an entry in the MISA version: what was done to the original, then to the
 * copy, newest first (UC 4.18 bước 4).
 */
export const MisaEntryHistory = ({ entryId }: { entryId: string }) => {
  const { t } = useTranslation(['misaVersion', 'journalBook']);
  const original = useJournalEntryHistoryQuery(entryId);
  const misa = useMisaEntryHistoryQuery(entryId);

  const ofOriginal = original.data?.map(({ actor, action, at }) => ({
    actor,
    action: t(`journalBook:entry.history.action.${action}`),
    at,
  }));
  const ofMisa = misa.data?.map(({ actor, action, at }) => ({
    actor,
    action: t(`history.${action}`),
    at,
  }));
  const events =
    ofOriginal && ofMisa
      ? [...ofMisa, ...ofOriginal].sort((one, other) => other.at.localeCompare(one.at))
      : undefined;

  return <EntryHistoryNote events={events} isFailed={original.isError || misa.isError} />;
};
