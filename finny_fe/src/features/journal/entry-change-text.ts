import { EApiErrorCode } from '@finny/shared';

import { formatVnMomentText, hasErrorCode } from '@/lib';

import type { TFunction } from 'i18next';

/**
 * UC 4.5 4b: the entry changed since the page read it, by someone else (MSG-CHUNG-02: who, the role
 * they did it by when it is known, when) or by the user in another browser tab (MSG-CHUNG-03). `null`
 * for any other failure.
 */
export const formatEntryChange = (t: TFunction<'journal'>, error: unknown): string | null => {
  if (hasErrorCode(error, EApiErrorCode.JournalEntryChangedByYou)) {
    const [number = '', time = ''] = error.mentions;
    return t('errors.JOURNAL_ENTRY_CHANGED_BY_YOU', { number, time: formatVnMomentText(time) });
  }
  if (!hasErrorCode(error, EApiErrorCode.JournalEntryChanged)) return null;
  const [number = '', name = '', role = '', time = ''] = error.mentions;
  if (!name || !time) return t('error.changedSinceRead', { ns: 'common' });
  return t(`errors.JOURNAL_ENTRY_CHANGED${role ? '' : '_NO_ROLE'}`, {
    number,
    name,
    role: t(`companyRole.${role}`, { ns: 'common', defaultValue: role }),
    time: formatVnMomentText(time),
  });
};
