import { EApiErrorCode } from '@finny/shared';

import { formatVnDateTime, getErrorTextKey, getNoSaveErrorText, hasErrorCode } from '@/lib';

import type { ILarkLink, ILarkLinkCandidate } from '@finny/shared';
import type { TFunction } from 'i18next';

/** `t` of `useTranslation('larkLink')`. */
type TTranslate = TFunction<'larkLink'>;

const DETAIL_SEPARATOR = ', ';

/** The two lines of a box with "Đóng": what happened, then what to do, from the word "Hãy". */
export interface ILarkLinkMessage {
  title: string;
  /** `null` for a failure of the request itself. */
  action: string | null;
}

/**
 * The linked account as the screen names it (UC-03, step 2): "Kế toán trưởng
 * (ktt.lark@hoanlong.vn, ou_3b7e92a1), Tự liên kết". An account without an email shows its id alone.
 */
export const formatLarkAccount = (
  { displayName, email, openId, source }: ILarkLink,
  t: TTranslate,
): string =>
  t('card.account', {
    name: displayName,
    details: [email, openId].filter((part) => part !== null).join(DETAIL_SEPARATOR),
    source: t(`source.${source}`),
  });

/** Whose Lark account a question is about: the name, and the email in brackets when there is one. */
export const formatLarkOwner = (
  { displayName, email }: Pick<ILarkLink, 'displayName' | 'email'>,
  t: TTranslate,
): string => (email ? t('owner.withEmail', { name: displayName, email }) : displayName);

/** UC-03, step 5: the question about the account Lark named. */
export const composeLinkQuestion = (candidate: ILarkLinkCandidate, t: TTranslate): string => {
  const account = formatLarkOwner(candidate, t);
  return candidate.replacesDisplayName === null
    ? t('confirm.link', { account })
    : t('confirm.change', { old: candidate.replacesDisplayName, account });
};

/** A moment inside a sentence: the time first, `HH:mm dd/MM/yyyy` (FIN-01, yêu cầu chung 23). */
export const formatLinkMoment = (iso: string): string => {
  const [day, time] = formatVnDateTime(new Date(iso)).split(' ');
  return `${time} ${day}`;
};

/** The refusals of the server that have a sentence of their own (UC-03, "Câu báo lỗi"). */
const REFUSALS = [
  [EApiErrorCode.LarkSignInFailed, 'signInFailed'],
  [EApiErrorCode.LarkAccountTaken, 'taken'],
  [EApiErrorCode.LarkAccountAlreadyLinked, 'alreadyLinked'],
  [EApiErrorCode.LarkAccountOutsideOrganisation, 'outside'],
  [EApiErrorCode.LarkLinkStateInvalid, 'stateInvalid'],
  [EApiErrorCode.LarkNotConnected, 'notConnected'],
  [EApiErrorCode.LarkLinkChanged, 'changed'],
] as const;

type TRefusalKey = (typeof REFUSALS)[number][1] | 'unlinkFailed' | 'phonesNotLoggedOut';

export const composeLarkLinkMessage = (key: TRefusalKey, t: TTranslate): ILarkLinkMessage => ({
  title: t(`refusal.${key}.title`),
  action: t(`refusal.${key}.action`),
});

const findRefusalKey = (error: unknown): TRefusalKey | undefined =>
  REFUSALS.find(([code]) => hasErrorCode(error, code))?.[1];

/** Why a link was not saved (E2 to E7); the common sentence for any other failure. */
export const composeLinkRefusal = (
  error: unknown,
  t: TTranslate,
  tCommon: TFunction<'common'>,
): ILarkLinkMessage => {
  const key = findRefusalKey(error);
  if (key) return composeLarkLinkMessage(key, t);
  return {
    title: getNoSaveErrorText(error, tCommon, (failure) => tCommon(getErrorTextKey(failure))),
    action: null,
  };
};

/** Why a link was not removed: someone changed it meanwhile (E10), or the save failed (E11). */
export const composeUnlinkRefusal = (error: unknown, t: TTranslate): ILarkLinkMessage =>
  composeLarkLinkMessage(
    hasErrorCode(error, EApiErrorCode.LarkLinkChanged) ? 'changed' : 'unlinkFailed',
    t,
  );
