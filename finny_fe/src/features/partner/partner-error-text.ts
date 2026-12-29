import { EApiErrorCode } from '@finny/shared';

import { formatVnMomentText, getErrorTextKey, hasErrorCode, isApiError, isSaveLost } from '@/lib';

import type { TFunction } from 'i18next';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/**
 * What was asked of a partner: MSG-CHUNG-05 names it when the partner is already merged. `change`:
 * something that belongs to the partner, changed from a menu rather than by "Lưu".
 */
export type TPartnerCommand =
  'save' | 'change' | 'activate' | 'deactivate' | 'delete' | 'changeCode' | 'use';

export interface IPartnerErrorContext {
  /** The record to be written, as a sentence starts with it: "Đối tác DT00125". */
  record: string;
  command: TPartnerCommand;
}

/** The record in the middle of a sentence: "Bạn vừa đổi đối tác DT00125 …". */
const lowerFirst = (text: string): string => text.charAt(0).toLocaleLowerCase() + text.slice(1);

/** MSG-CHUNG-02 and 10. `mentions`: who, the code of their role ('' of several or none), when. */
const describeActor = (
  key: 'changed' | 'removed',
  record: string,
  [name = '', role = '', time = '']: readonly string[],
  t: TTranslate,
): string => {
  if (!name || !time) return t('error.changedSinceRead', { ns: 'common' });
  const values = { record, name, time: formatVnMomentText(time) };
  if (!role) return t(`record.${key}NoRole`, values);
  return t(`record.${key}`, {
    ...values,
    role: t(`companyRole.${role}`, { ns: 'common', defaultValue: role }),
  });
};

/**
 * What became of the record since the page read it ("Hai người sửa cùng lúc", FIN-03 mục 6). `null`:
 * the write failed for another reason.
 */
const describeMeanwhile = (
  error: unknown,
  { record, command }: IPartnerErrorContext,
  t: TTranslate,
): string | null => {
  if (!isApiError(error)) return null;
  const { code, mentions } = error;
  const [first = '', ...rest] = mentions;
  // To a merged partner, changing what belongs to it is editing it.
  const mergedKey = command === 'change' ? 'save' : command;
  switch (code) {
    case EApiErrorCode.ChangedSinceRead:
      return describeActor('changed', record, mentions, t);
    case EApiErrorCode.ChangedSinceReadByYou:
      return t('record.changedByYou', {
        record: lowerFirst(record),
        time: formatVnMomentText(first),
      });
    // The deletion of the partner takes its accounts and settings along: the partner is named.
    case EApiErrorCode.PartnerRemoved:
      return describeActor('removed', t('record.partner', { code: first }), rest, t);
    case EApiErrorCode.PartnerBankAccountRemoved:
      return describeActor('removed', record, mentions, t);
    // MSG-CHUNG-05.
    case EApiErrorCode.PartnerMerged:
      return first && rest[0]
        ? t(`record.merged.${mergedKey}`, { code: first, kept: rest[0] })
        : t('error.changedSinceRead', { ns: 'common' });
    // MSG-CHUNG-04: gone, and nothing tells who did it.
    case EApiErrorCode.NotFound:
      return t('error.doneBySomeoneElse', { ns: 'common' });
    default:
      return null;
  }
};

/**
 * Why a write to a partner, or to what belongs to it, failed, once the feature has no words of its
 * own for it: what became of the record meanwhile, then the common sentences.
 */
export const getPartnerErrorText = (
  error: unknown,
  context: IPartnerErrorContext,
  t: TTranslate,
): string => {
  const meanwhile = describeMeanwhile(error, context, t);
  if (meanwhile !== null) return meanwhile;
  // MSG-CHUNG-34 is about what was typed and about "Lưu".
  if (context.command === 'save' && isSaveLost(error)) return t('error.notSaved', { ns: 'common' });
  const key = getErrorTextKey(error);
  // UC 4.8 4a: the deletion itself failed, and the server undid it whole. Not said after a timeout,
  // when the partner may well be gone.
  if (context.command === 'delete' && key === 'error.unexpected') {
    return t('detail.deleteRolledBack');
  }
  return t(key, { ns: 'common' });
};

/** The page no longer shows the record as it is, so the same write would be refused again. */
export const isPartnerOutOfDate = (error: unknown): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.ChangedSinceRead,
    EApiErrorCode.ChangedSinceReadByYou,
    EApiErrorCode.DoneBySomeoneElse,
    EApiErrorCode.PartnerMerged,
    EApiErrorCode.PartnerRemoved,
  );
