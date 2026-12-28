import { EApiErrorCode } from '@finny/shared';

import { isApiError } from './api-error';
import { NetworkError } from './network-error';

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
  | 'error.unavailable'
  | 'error.auditLogWriteFailed'
  | 'error.ledgerBusy'
  | 'error.unexpected';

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
  [EApiErrorCode.ChangedSinceRead]: 'error.changedSinceRead',
  [EApiErrorCode.JournalEntryStale]: 'error.changedSinceRead',
  [EApiErrorCode.RoleDetailsChanged]: 'error.changedSinceRead',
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
