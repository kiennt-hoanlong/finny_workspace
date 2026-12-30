import { EApiErrorCode, EAuditObjectType } from '@finny/shared';

import { findStaleRecordText, getErrorTextWithCode, hasErrorCode, isSaveLost } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import type { TFunction } from 'i18next';

/**
 * What was asked of a partner: MSG-CHUNG-05 names it when the partner is already merged. `change`:
 * something that belongs to the partner, changed from a menu rather than by "Lưu". Its files have
 * words of their own (FIN-21 UC-05 E9, E10; UC-07 E1).
 */
export type TPartnerCommand =
  | 'save'
  | 'change'
  | 'activate'
  | 'deactivate'
  | 'delete'
  | 'changeCode'
  | 'use'
  | 'addFile'
  | 'editFile'
  | 'removeFile';

/** MSG-CHUNG-05: the partner was merged meanwhile, and the partner kept is where to do it now. */
const findMergedText = (
  error: unknown,
  command: TPartnerCommand,
  t: TFunction<'partner'>,
  tCommon: TFunction<'common'>,
): string | null => {
  if (!hasErrorCode(error, EApiErrorCode.PartnerMerged)) return null;
  const [code, kept] = error.mentions;
  if (!code || !kept) return tCommon('error.changedSinceRead');
  // To a merged partner, changing what belongs to it is editing it.
  return t(`record.merged.${command === 'change' ? 'save' : command}`, { code, kept });
};

/**
 * Why a write to a partner, or to what belongs to it, failed, once the feature has no words of its
 * own for it: what became of the record meanwhile ("Hai người sửa cùng lúc", FIN-03 mục 6), then
 * the common sentences.
 */
export const getPartnerErrorText = (
  error: unknown,
  command: TPartnerCommand,
  t: TFunction<'partner'>,
  tCommon: TFunction<'common'>,
): string => {
  const meanwhile =
    findMergedText(error, command, t, tCommon) ?? findStaleRecordText(error, tCommon);
  if (meanwhile !== null) return meanwhile;
  // MSG-CHUNG-04: gone, and nothing tells who did it.
  if (hasErrorCode(error, EApiErrorCode.NotFound)) return tCommon('error.doneBySomeoneElse');
  // The page offered to delete it while "Dùng đối tác này" had added it; a merge has since, or a
  // code change.
  if (hasErrorCode(error, EApiErrorCode.PartnerAliasKept, EApiErrorCode.PartnerOldCodeKept)) {
    return tCommon('error.changedSinceRead');
  }
  // MSG-CHUNG-34 is about what was typed and about "Lưu".
  if ((command === 'save' || command === 'editFile') && isSaveLost(error)) {
    return tCommon('error.notSaved');
  }
  const { key, code } = getErrorTextWithCode(error);
  // UC 4.8 4a: the deletion itself failed, and the server undid it whole. Not said after a timeout,
  // when the partner may well be gone.
  if (command === 'delete' && (key === 'error.unexpected' || key === 'error.unexpectedWithCode')) {
    return t('detail.deleteRolledBack');
  }
  return tCommon(key, { code });
};

/** The common sentence of a failure, through `t` of the feature, with its code (MSG-CHUNG-33). */
export const getCommonErrorText = (error: unknown, t: TFunction<'partner'>): string => {
  const { key, code } = getErrorTextWithCode(error);
  return t(key, { ns: 'common', code });
};

/** Someone else deleted the partner itself, not an account or a setting of it (MSG-CHUNG-10). */
export const isPartnerRemoved = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.RecordRemoved) &&
  error.mentions[0] === EAuditObjectType.Partner;

/** The page no longer shows the record as it is, so the same write would be refused again. */
export const isPartnerOutOfDate = (error: unknown): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.RecordChanged,
    EApiErrorCode.RecordChangedByYou,
    EApiErrorCode.RecordRemoved,
    EApiErrorCode.DoneBySomeoneElse,
    EApiErrorCode.PartnerMerged,
    EApiErrorCode.PartnerAliasKept,
    EApiErrorCode.PartnerOldCodeKept,
    EApiErrorCode.NotFound,
  );

/** UC 4.1 8d: a group goes only once no partner is in it. */
export const getGroupHasPartnersText = (partnerCount: number, t: TFunction<'partner'>): string =>
  t('group.hasPartners', { count: partnerCount, total: formatVnNumber(partnerCount, 0) });

/** Why a partner group was not saved or deleted: a partner may have joined it meanwhile. */
export const getPartnerGroupErrorText = (
  error: unknown,
  command: 'save' | 'delete',
  t: TFunction<'partner'>,
  tCommon: TFunction<'common'>,
): string =>
  hasErrorCode(error, EApiErrorCode.PartnerGroupHasPartners)
    ? getGroupHasPartnersText(Number(error.mentions[0]), t)
    : getPartnerErrorText(error, command, t, tCommon);
