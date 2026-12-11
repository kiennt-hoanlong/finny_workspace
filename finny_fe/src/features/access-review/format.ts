import { EApiErrorCode } from '@finny/shared';

import {
  formatVnDate,
  formatVnDateTime,
  formatVnDateTimeSeconds,
  formatVnTime,
  getErrorTextKey,
  hasErrorCode,
} from '@/lib';

import type { IReviewSession } from '@finny/shared';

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

/** Notes of a row, in the order the API gives them. */
export const joinReviewNotes = (notes: string[]): string => notes.join(' · ');

/** What to say about a session that could not be ended, with its namespace. */
export const getEndSessionErrorTextKey = (error: unknown): string =>
  hasErrorCode(error, EApiErrorCode.SessionNotFound)
    ? 'accessReview:sessions.notFound'
    : `common:${getErrorTextKey(error)}`;
