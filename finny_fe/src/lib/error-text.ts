import { EApiErrorCode } from '@finny/shared';

import { isApiError } from './api-error';
import { NetworkError } from './network-error';
import { findStaleRecordText } from './stale-record-text';

import type { TFunction } from 'i18next';

/** Keys of the `common` namespace: what to tell the user about a failure no feature explains. */
export type TErrorTextKey =
  | 'error.timeout'
  | 'error.network'
  | 'error.rateLimited'
  | 'error.forbidden'
  | 'error.companyInactive'
  | 'error.workingCompanyChanged'
  | 'error.workingCompanyMoved'
  | 'error.changedSinceRead'
  | 'error.doneBySomeoneElse'
  | 'error.unavailable'
  | 'error.auditLogWriteFailed'
  | 'error.ledgerBusy'
  | 'error.unexpected';

const SERVER_ERROR = 500;
const GATEWAY_TIMEOUT = 504;

const TEXT_BY_CODE: Partial<Record<EApiErrorCode, TErrorTextKey>> = {
  [EApiErrorCode.RateLimited]: 'error.rateLimited',
  [EApiErrorCode.Forbidden]: 'error.forbidden',
  [EApiErrorCode.PermissionDenied]: 'error.forbidden',
  // For a page to say until it is taken down for the profile (`RequireAuth`), whose own sentence is
  // then the only one left: nothing of the frame repeats this.
  [EApiErrorCode.ResignedProfileOnly]: 'error.forbidden',
  [EApiErrorCode.CompanyInactive]: 'error.companyInactive',
  [EApiErrorCode.WorkingCompanyChanged]: 'error.workingCompanyChanged',
  // The record was saved by someone else since the page read it: trying again cannot help.
  [EApiErrorCode.JournalEntryStale]: 'error.changedSinceRead',
  [EApiErrorCode.RoleDetailsChanged]: 'error.changedSinceRead',
  [EApiErrorCode.DoneBySomeoneElse]: 'error.doneBySomeoneElse',
  [EApiErrorCode.EntryImportStale]: 'error.doneBySomeoneElse',
  [EApiErrorCode.UpstreamUnavailable]: 'error.unavailable',
  [EApiErrorCode.AuditLogWriteFailed]: 'error.auditLogWriteFailed',
  [EApiErrorCode.LedgerBusy]: 'error.ledgerBusy',
};

/** By name, not by class: a DOMException is not an `Error` in every environment. */
const isNamed = (error: unknown, name: string): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === name;

/**
 * The message for a failure that the feature has no words of its own for. A feature maps the
 * codes of its business rules and leaves the rest to this.
 *
 * A request that ran out of time, here or between this app's server and the backend, may still
 * have been carried out: `error.timeout` says so, because nothing sends a write again.
 */
export const getErrorTextKey = (error: unknown): TErrorTextKey => {
  if (isApiError(error)) {
    if (error.status === GATEWAY_TIMEOUT) return 'error.timeout';
    // Its two names are variables every sentence can use (`createI18n`).
    if (error.isMoveKnown) return 'error.workingCompanyMoved';
    return TEXT_BY_CODE[error.code] ?? 'error.unexpected';
  }
  if (isNamed(error, 'TimeoutError')) return 'error.timeout';
  if (error instanceof NetworkError) return 'error.network';
  return 'error.unexpected';
};

/** FIN-02 NFR 7: no answer from Finny, here or behind this app's server; what was typed stays. */
export const isConnectionLost = (error: unknown): boolean =>
  error instanceof NetworkError ||
  (isApiError(error) && error.code === EApiErrorCode.UpstreamUnavailable);

/** MSG-CHUNG-34: a "Lưu" got no answer. One that ran out of time may have been carried out. */
export const isSaveLost = (error: unknown): boolean =>
  isConnectionLost(error) && getErrorTextKey(error) !== 'error.timeout';

/** No answer, or none in time: a write may have been carried out all the same. */
export const isAnswerLost = (error: unknown): boolean =>
  isConnectionLost(error) || getErrorTextKey(error) === 'error.timeout';

/**
 * MSG-CHUNG-36: the backend failed half-way through a write and undid all of it. One that ran out of
 * time may have been carried out: `error.timeout` says so instead.
 */
export const isFailedMidway = (error: unknown): boolean =>
  isApiError(error) && error.status >= SERVER_ERROR && error.status !== GATEWAY_TIMEOUT;

/**
 * `isFailedMidway` with nothing more to say than MSG-CHUNG-36: a log that could not be written and a
 * backend out of reach have sentences of their own.
 */
export const isUndoneWrite = (error: unknown): boolean =>
  isFailedMidway(error) && getErrorTextKey(error) === 'error.unexpected';

export interface IErrorText {
  key: TErrorTextKey | 'error.unexpectedWithCode';
  /** With `error.unexpectedWithCode`: what the user quotes in a report. */
  code?: string;
}

/** The common message, with the code to look an unexpected failure up by (FIN-01 NFR 14). */
export const getErrorTextWithCode = (error: unknown): IErrorText => {
  const key = getErrorTextKey(error);
  return key === 'error.unexpected' && isApiError(error) && error.requestId
    ? { key: 'error.unexpectedWithCode', code: error.requestId }
    : { key };
};

/** What FIN-02 says of a write in words of its own, before those of `getErrorTextKey`. */
const WRITE_TEXT_BY_CODE = {
  // 2.3 dòng 9: the form was opened at another company than the one now worked in.
  [EApiErrorCode.WorkingCompanyChanged]: 'error.formCompanyChanged',
  // MSG-CHUNG-04: someone else deleted or changed the record first.
  [EApiErrorCode.NotFound]: 'error.doneBySomeoneElse',
  [EApiErrorCode.NumberingRuleNotLocked]: 'error.doneBySomeoneElse',
} as const;

const hasWriteText = (code: EApiErrorCode): code is keyof typeof WRITE_TEXT_BY_CODE =>
  code in WRITE_TEXT_BY_CODE;

/**
 * The last resort of a write refused on a screen of FIN-02, once the feature has no words of its
 * own (overview 2.3). A read that failed is told by `ReadFailure`: it has nothing to save.
 */
export const getWriteErrorText = (error: unknown, tCommon: TFunction<'common'>): string => {
  const { key, code } = getErrorTextWithCode(error);
  if (isSaveLost(error)) return tCommon('error.notSaved');
  if (isApiError(error) && hasWriteText(error.code)) return tCommon(WRITE_TEXT_BY_CODE[error.code]);
  return findStaleRecordText(error, tCommon) ?? tCommon(key, { code });
};

/**
 * For a press that saves nothing the user typed (a check, an export): a lost connection is told
 * without "Dữ liệu chưa được lưu… bấm Lưu lại". What decides is whether the user pressed "Lưu" on
 * data they typed, not whether the endpoint writes: a check run by "Lưu" keeps `getWriteErrorText`.
 * `describeError`: the feature's sentence of any other failure.
 */
export const getNoSaveErrorText = (
  error: unknown,
  tCommon: TFunction<'common'>,
  describeError: (error: unknown) => string,
): string => (isConnectionLost(error) ? tCommon(getErrorTextKey(error)) : describeError(error));
