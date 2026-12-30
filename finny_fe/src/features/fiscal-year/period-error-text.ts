import { EApiErrorCode, EPeriodLockConditionCode } from '@finny/shared';

import { getNoSaveErrorText, getWriteErrorText, hasErrorCode, isApiError } from '@/lib';

import { formatPeriodMention } from './fiscal-year-view';

import type { IPeriodLockCondition } from '@finny/shared';
import type { TFunction } from 'i18next';

/** What each refusal of UC 4.4 quotes, in the order of `mentions`; each one a period. */
const PERIOD_MENTIONS: Partial<Record<EApiErrorCode, readonly string[]>> = {
  [EApiErrorCode.PeriodAlreadyLocked]: ['period'],
  [EApiErrorCode.PeriodNotLocked]: ['period'],
  [EApiErrorCode.PeriodReopenPending]: ['period'],
  [EApiErrorCode.PeriodPreLocked]: ['period', 'first'],
  [EApiErrorCode.PeriodNotLastLocked]: ['period'],
  [EApiErrorCode.PeriodReopenReasonRequired]: [],
  [EApiErrorCode.PeriodLockReasonTooLong]: [],
};

/** What each condition not met quotes (3a, 3b, 3f), in the order of its `mentions`. */
const CONDITION_MENTIONS: Partial<Record<EPeriodLockConditionCode, readonly string[]>> = {
  [EPeriodLockConditionCode.PreviousPeriodsLocked]: ['period', 'previous'],
  [EPeriodLockConditionCode.NoDraftEntries]: ['period', 'count'],
  [EPeriodLockConditionCode.ChiefAccountantNamed]: ['company'],
  [EPeriodLockConditionCode.BalancesReconciled]: ['company', 'count'],
  [EPeriodLockConditionCode.NoOpenIncident]: ['company'],
};

/** Mentions named in order; a period `YYYY-MM` is written `MM/YYYY`. */
const nameMentions = (mentions: readonly string[], names: readonly string[]) =>
  Object.fromEntries(
    names.map((name, index) => [name, formatPeriodMention(mentions[index] ?? '')]),
  );

/** The sentence under a condition not met (3a, 3b, 3f); `null` for one that has none. */
export const getConditionText = (
  { code, isMet, mentions, reconciliation }: IPeriodLockCondition,
  t: TFunction<'fiscalYear'>,
): string | null => {
  // 3d, second sentence: the run did not end, so nothing is known of the differences.
  if (!isMet && reconciliation?.isFinished === false) {
    return t(
      'periodLock.unmetText.BALANCES_RECONCILED_UNFINISHED',
      nameMentions(mentions, ['period']),
    );
  }
  const names = CONDITION_MENTIONS[code];
  if (isMet || !names) return null;
  return t(`periodLock.unmetText.${code}`, nameMentions(mentions, names));
};

/**
 * What a failure of the server is called: the mid-way failure of a lock or a reopening (FIN-01
 * mục 6 dòng 21), or for "Kiểm tra sổ", which writes one record only, the unexpected error with
 * its reference code (dòng 14).
 */
export type TPeriodFailedKey = 'periodLock.failed' | 'periodReopen.failed' | 'ledgerCheck';

interface IPeriodErrorTextContext {
  t: TFunction<'fiscalYear'>;
  tCommon: TFunction<'common'>;
  companyName: string;
  failedKey: TPeriodFailedKey;
}

const SERVER_ERROR = 500;
/** A request that ran out of time may have been carried out: the common sentence says so. */
const GATEWAY_TIMEOUT = 504;

/**
 * Khóa 5a and its match for a reopening: the backend failed mid-way and undid everything. The
 * screen says so above the list (Figma 1475:266945).
 */
export const isFailedMidway = (error: unknown): boolean =>
  isApiError(error) && error.status >= SERVER_ERROR && error.status !== GATEWAY_TIMEOUT;

const isRefusedByRole = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.Forbidden, EApiErrorCode.PermissionDenied);

/** Mở lại 1a, 1b, 1c, 2a, 2b: the period cannot be reopened (Figma 1475:267243). */
export const isReopenBlocked = (error: unknown): boolean =>
  isRefusedByRole(error) ||
  hasErrorCode(
    error,
    EApiErrorCode.PeriodNotLocked,
    EApiErrorCode.PeriodReopenPending,
    EApiErrorCode.PeriodNotLastLocked,
    EApiErrorCode.PeriodPreLocked,
  );

/** The sentence of a refused lock, reopening or ledger check, word for word as UC 4.4 writes it. */
export const getPeriodErrorText = (
  error: unknown,
  { t, tCommon, companyName, failedKey }: IPeriodErrorTextContext,
): string => {
  const describeRest = (rest: unknown): string => getWriteErrorText(rest, tCommon);
  const restText =
    failedKey === 'ledgerCheck'
      ? getNoSaveErrorText(error, tCommon, describeRest)
      : describeRest(error);
  if (!isApiError(error)) return restText;
  const names = PERIOD_MENTIONS[error.code];
  if (names) return t(`error.${error.code}`, nameMentions(error.mentions, names));
  if (error.code === EApiErrorCode.CompanyInactive) {
    return tCommon('company.inactiveNotice', { company: companyName });
  }
  // Mở lại 1a: the guard refuses whoever holds no role with "Mở lại" on.
  if (failedKey === 'periodReopen.failed' && isRefusedByRole(error)) {
    return t('error.reopenForbidden', { company: companyName });
  }
  // The one failure of the server with a sentence of its own, on every screen (FIN-21 UC 4.1, E1).
  if (error.code === EApiErrorCode.AuditLogWriteFailed) return restText;
  if (isFailedMidway(error) && failedKey !== 'ledgerCheck') return t(failedKey);
  if (isFailedMidway(error) && error.requestId) {
    return tCommon('error.unexpectedWithCode', { code: error.requestId });
  }
  return restText;
};
