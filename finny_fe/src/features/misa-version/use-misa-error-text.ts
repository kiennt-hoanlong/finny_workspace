import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatJournalErrorCode } from '@/features/journal';
import {
  formatVnMomentText,
  getNoSaveErrorText,
  getRecordActor,
  getWriteErrorText,
  hasErrorCode,
  isApiError,
  isConnectionLost,
  isFailedMidway,
} from '@/lib';

import type { TFunction } from 'i18next';

/** What was pressed: "Lưu" of the form, a choice of UC 4.20, or "Chốt version MISA". */
export type TMisaEntryWork = 'edit' | 'choose' | 'close';

/**
 * 4.18 4d, 4.20 3b and 3c: the entry is no longer what the page read. The record is named "bút
 * toán" and its number, in the common sentences (MSG-CHUNG-02, 03, 04).
 */
const findChangeText = (
  error: unknown,
  t: TFunction<'misaVersion'>,
  tCommon: TFunction<'common'>,
): string | null => {
  if (hasErrorCode(error, EApiErrorCode.MisaEntryHandled)) {
    return tCommon('error.doneBySomeoneElse');
  }
  if (hasErrorCode(error, EApiErrorCode.MisaEntryChangedByYou)) {
    const [entryNumber = '', time = ''] = error.mentions;
    return tCommon('stale.changedByYou', {
      record: t('error.recordInSentence', { entryNumber }),
      time: formatVnMomentText(time),
    });
  }
  if (!hasErrorCode(error, EApiErrorCode.MisaEntryChanged)) return null;
  const actor = getRecordActor(error, tCommon);
  if (!actor) return tCommon('error.changedSinceRead');
  return tCommon(`stale.changed${actor.role ? '' : 'NoRole'}`, {
    record: t('error.record', { entryNumber: actor.code }),
    who: actor.name,
    role: actor.role,
    time: actor.time,
  });
};

/** Why the MISA version could not be written, word for word as UC 4.18 to 4.20 say. */
export const useMisaErrorText = () => {
  const { t } = useTranslation('misaVersion');
  const { t: tJournal } = useTranslation('journal');
  const { t: tCommon } = useTranslation('common');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  /** The sentence of a refusal; `null` for a failure that is none. */
  const describeRefusal = (error: unknown, work: TMisaEntryWork): string | null => {
    if (hasErrorCode(error, EApiErrorCode.MisaEntryNotFound)) {
      return t('error.notFound', { entryNumber: error.mentions[0] });
    }
    if (hasErrorCode(error, EApiErrorCode.MisaEntryNeedsReview)) return t('error.needsReview');
    if (hasErrorCode(error, EApiErrorCode.JournalEntryNoChange)) return t('error.noChange');
    if (hasErrorCode(error, EApiErrorCode.CompanyInactive)) {
      return tCommon('company.inactiveNotice', { company });
    }
    if (hasErrorCode(error, EApiErrorCode.PermissionDenied, EApiErrorCode.Forbidden)) {
      return t(work === 'close' ? 'error.forbiddenToClose' : 'error.forbidden', { company });
    }
    return (
      findChangeText(error, t, tCommon) ??
      formatJournalErrorCode(tJournal, isApiError(error) ? error.code : null, company)
    );
  };

  return (error: unknown, work: TMisaEntryWork): string => {
    const describe = (failure: unknown): string => {
      const refusal = describeRefusal(failure, work);
      if (refusal) return refusal;
      // Finny out of reach is told as such, and what was typed stays (MSG-CHUNG-34).
      return isFailedMidway(failure) && !isConnectionLost(failure)
        ? t(`error.failed.${work}`)
        : getWriteErrorText(failure, tCommon);
    };
    return work === 'edit' ? describe(error) : getNoSaveErrorText(error, tCommon, describe);
  };
};
