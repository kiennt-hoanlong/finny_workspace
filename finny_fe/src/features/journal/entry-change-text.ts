import { EApiErrorCode } from '@finny/shared';

import { formatRecordChange, hasErrorCode } from '@/lib';

import type { TFunction } from 'i18next';

/**
 * The entry is not what the page read any more: someone saved, posted or deleted it since. What is
 * said of it asks to load the page again.
 */
export const OUTDATED_ENTRY_CODES: readonly EApiErrorCode[] = [
  EApiErrorCode.JournalEntryChanged,
  EApiErrorCode.JournalEntryChangedByYou,
  EApiErrorCode.JournalEntryRemoved,
  EApiErrorCode.JournalEntryStale,
  EApiErrorCode.JournalEntryNotDraft,
  EApiErrorCode.JournalEntryNotFound,
  // The mark of a file went with its line, or with the draft.
  EApiErrorCode.EntryImportStale,
];

/** A draft has no number to be named by. */
const nameEntry = (t: TFunction<'journal'>, number: string): string =>
  number ? t('entryRecord.numbered', { number }) : t('entryRecord.draft');

/**
 * An entry changed since the page read it, by someone else (MSG-CHUNG-02) or by the user in another
 * browser tab (MSG-CHUNG-03), or a draft someone deleted (MSG-CHUNG-10): UC 4.2 and UC 4.5 4b.
 * `null` for any other failure.
 */
export const formatEntryChange = (
  t: TFunction<'journal'>,
  tCommon: TFunction<'common'>,
  error: unknown,
): string | null => {
  if (hasErrorCode(error, EApiErrorCode.JournalEntryRemoved)) {
    return formatRecordChange(tCommon, 'removed', nameEntry(t, ''), error.mentions);
  }
  const isOwn = hasErrorCode(error, EApiErrorCode.JournalEntryChangedByYou);
  if (!isOwn && !hasErrorCode(error, EApiErrorCode.JournalEntryChanged)) return null;
  const [number = '', ...change] = error.mentions;
  return formatRecordChange(
    tCommon,
    isOwn ? 'changedByYou' : 'changed',
    nameEntry(t, number),
    change,
  );
};
