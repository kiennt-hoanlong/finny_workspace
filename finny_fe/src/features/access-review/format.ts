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
  { userId, notes, cashSourceLabel }: IAccessReviewRow,
  t: TFunction<'accessReview'>,
): string[] =>
  notes.map((note) =>
    note === EAttentionNote.DualRole && userId !== null && cashSourceLabel !== null
      ? t('review.dualRoleWithSources', { sources: cashSourceLabel })
      : t(`review.note.${note}`),
  );

/** Notes of a row, in the order the API gives them. */
export const joinReviewNotes = (notes: string[]): string => notes.join(' · ');

/** What to say about a session that could not be ended, with its namespace. */
export const getEndSessionErrorTextKey = (error: unknown): string =>
  hasErrorCode(error, EApiErrorCode.SessionNotFound)
    ? 'accessReview:sessions.notFound'
    : `common:${getErrorTextKey(error)}`;
