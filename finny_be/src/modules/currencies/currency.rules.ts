import { BASE_CURRENCY_CODE, EApiErrorCode } from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';

/** A refusal of a currency change: the code the frontend branches on, and what the text names. */
export interface ICurrencyConflict {
  code: EApiErrorCode;
  mentions: string[];
}

interface ICurrencyFacts {
  code: string;
  isBase: boolean;
  decimals: number;
}

/** A cash source of the currency, as the deactivation rules read it. */
export interface ICurrencySourceFacts {
  code: string;
  status: CashSourceStatus;
  /** An inactive source with "Dùng lại" waiting for the CEO. */
  hasPendingReactivation: boolean;
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): ICurrencyConflict => ({
  code,
  mentions,
});

const isBaseCode = (code: string): boolean => code === BASE_CURRENCY_CODE;

/** 2b (QT-52 b): only VND carries the base mark. */
export const findCreateConflict = (
  input: Pick<ICurrencyFacts, 'code' | 'isBase'>,
): ICurrencyConflict | null =>
  input.isBase && !isBaseCode(input.code) ? conflict(EApiErrorCode.CurrencyBaseOnlyVnd) : null;

/** The code never changes (câu 3); 2b; VND keeps its mark (câu 2); a used one keeps its decimals (câu 4). */
export const findUpdateConflict = (
  current: ICurrencyFacts,
  isUsed: boolean,
  input: Pick<ICurrencyFacts, 'decimals' | 'isBase'> & { code?: string },
): ICurrencyConflict | null => {
  if (input.code !== undefined && input.code !== current.code) {
    return conflict(EApiErrorCode.CurrencyCodeLocked);
  }
  if (isBaseCode(current.code) && !input.isBase) {
    return conflict(EApiErrorCode.CurrencyBaseFlagLocked);
  }
  if (!isBaseCode(current.code) && input.isBase) {
    return conflict(EApiErrorCode.CurrencyBaseOnlyVnd);
  }
  if (isUsed && input.decimals !== current.decimals) {
    return conflict(EApiErrorCode.CurrencyDecimalsLocked, [current.code]);
  }
  return null;
};

/**
 * 2c, 2g, and issue #19: an active source blocks it, so does one waiting for the CEO to be
 * created or used again. An active source is named first.
 */
export const findDeactivateConflict = (
  currency: Pick<ICurrencyFacts, 'code'>,
  sources: readonly ICurrencySourceFacts[],
): ICurrencyConflict | null => {
  if (isBaseCode(currency.code)) {
    return conflict(EApiErrorCode.CurrencyBaseCannotDeactivate);
  }
  const active = sources.find((source) => source.status === CashSourceStatus.ACTIVE);
  if (active) {
    return conflict(EApiErrorCode.CurrencyUsedByActiveCashSource, [currency.code, active.code]);
  }
  const pending = sources.find(
    (source) => source.status === CashSourceStatus.PENDING || source.hasPendingReactivation,
  );
  return pending
    ? conflict(EApiErrorCode.CurrencyUsedByPendingCashSource, [currency.code, pending.code])
    : null;
};

/** 2d (QT-02); VND is never deleted (issue #25 câu 1). */
export const findDeleteConflict = (
  currency: Pick<ICurrencyFacts, 'code'>,
  isUsed: boolean,
): ICurrencyConflict | null => {
  if (isBaseCode(currency.code)) {
    return conflict(EApiErrorCode.CurrencyBaseCannotDelete);
  }
  return isUsed ? conflict(EApiErrorCode.CurrencyInUse) : null;
};
