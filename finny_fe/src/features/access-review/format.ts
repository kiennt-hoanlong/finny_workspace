import { EApiErrorCode, EAttentionNote } from '@finny/shared';

import {
  formatRoleName,
  formatVnDate,
  formatVnDateTime,
  formatVnDateTimeSeconds,
  formatVnTime,
  getErrorTextKey,
  hasErrorCode,
} from '@/lib';

import type { IAccessReviewRow, IReviewSession } from '@finny/shared';
import type { TFunction } from 'i18next';

/** The role of a row, if it is about one; `t` of `useTranslation('common')`. */
export const formatReviewRole = (
  { role, roleName }: IAccessReviewRow,
  t: TFunction<'common'>,
): string => (role && roleName ? formatRoleName(role, roleName, t) : '');

/** A day the API sends as an ISO string, as `dd/MM/yyyy` in Vietnam time. */
export const formatReviewDate = (iso: string | null): string =>
  iso ? formatVnDate(new Date(iso)) : '';

/** `dd/MM/yyyy HH:mm` in Vietnam time. */
export const formatReviewDateTime = (iso: string): string => formatVnDateTime(new Date(iso));

/** `HH:mm` in Vietnam time. */
export const formatReviewTime = (iso: string): string => formatVnTime(new Date(iso));

/** `dd/MM/yyyy HH:mm:ss` in Vietnam time: login attempts come seconds apart. */
export const formatAttemptTime = (iso: string): string => formatVnDateTimeSeconds(new Date(iso));

/** `Chrome · Máy tính`, or the device alone when the browser is not known. */
export const formatReviewDevice = (
  deviceLabel: string,
  browser: IReviewSession['browser'],
): string => (browser ? `${browser} · ${deviceLabel}` : deviceLabel);

/**
 * The notes of a row, each as read. On the row of an accountant who keeps cash, "Được kiêm nhiệm"
 * names the sources (FIN-01 UC 4.12 bước 3, QT-37.3 e); a row of its own about a source names it
 * in the place of the user instead.
 */
export const composeReviewNotes = (
  { userId, notes, cashSourceLabel, isRoleWithoutScreen }: IAccessReviewRow,
  t: TFunction<'accessReview'>,
): string[] =>
  notes.flatMap((note) => {
    if (note === EAttentionNote.DualRole && userId !== null && cashSourceLabel !== null) {
      return [t('review.dualRoleWithSources', { sources: cashSourceLabel })];
    }
    const text = t(`review.note.${note}`);
    // QT-46.6 d: why someone with this role has nothing to log in for.
    return note === EAttentionNote.Inactive90Days && isRoleWithoutScreen
      ? [text, t('review.roleWithoutScreen')]
      : [text];
  });

/** Notes of a row, in the order the API gives them. */
export const joinReviewNotes = (notes: string[]): string => notes.join(' · ');

/**
 * What is asked before a session is ended (UC 4.12, luồng kết thúc phiên 1; K1c). The device alone,
 * as the spec writes it, without the browser the list shows beside it.
 */
export const composeEndSessionQuestion = (
  { isCurrent, userName, device, ip }: IReviewSession,
  t: TFunction<'accessReview'>,
): string => {
  if (isCurrent) return t('sessions.endOwn.question');
  const values = { name: userName, device: t(`sessions.device.${device}`) };
  return ip
    ? t('sessions.endOther.question', { ...values, ip })
    : t('sessions.endOther.questionWithoutIp', values);
};

/** What to say about a session that could not be ended, with its namespace (Z1a). */
export const getEndSessionErrorTextKey = (error: unknown): string => {
  if (hasErrorCode(error, EApiErrorCode.SessionNotFound)) return 'accessReview:sessions.notFound';
  const key = getErrorTextKey(error);
  return key === 'error.unexpected' ? 'accessReview:sessions.endFailed' : `common:${key}`;
};
