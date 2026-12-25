import { EApiErrorCode } from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';

/** A cash source pointing at the account, as the rule reads it. */
export interface IAccountCashSource {
  code: string;
  companyId: string;
  status: CashSourceStatus;
  /** An inactive source with "Dùng lại" waiting for the CEO. */
  hasPendingReactivation: boolean;
}

export interface IAccountCashUse {
  code: EApiErrorCode;
  /** The account code, then the sources the viewer may see, or how many there are. */
  mentions: string[];
}

const namesOrCount = (
  sources: readonly IAccountCashSource[],
  visibleCompanyIds: ReadonlySet<string>,
): string[] =>
  sources.every((source) => visibleCompanyIds.has(source.companyId))
    ? sources.map((source) => source.code)
    : [String(sources.length)];

/** It waits for the CEO: to be added, or to be used again. */
const isWaiting = (source: IAccountCashSource): boolean =>
  source.status === CashSourceStatus.PENDING || source.hasPendingReactivation;

/**
 * UC 4.2 nhánh 1c and 3b, issue #19, QT-60 e. A stop is refused by the active sources, at any
 * company; with none of those, by the ones waiting for the CEO. A deletion is refused here only
 * when every source waits (3b): any other source is a use the foreign key answers with 3a, which
 * comes first. Sources of a company the viewer has no View at are only counted.
 */
export const findCashSourceUse = (
  accountCode: string,
  sources: readonly IAccountCashSource[],
  visibleCompanyIds: ReadonlySet<string>,
  isDeactivation: boolean,
): IAccountCashUse | null => {
  const active = sources.filter((source) => source.status === CashSourceStatus.ACTIVE);
  if (isDeactivation && active.length > 0) {
    return {
      code: EApiErrorCode.AccountUsedByCashSource,
      mentions: [accountCode, ...namesOrCount(active, visibleCompanyIds)],
    };
  }
  const waiting = sources.filter(isWaiting);
  const isRefused = isDeactivation ? waiting.length > 0 : waiting.length === sources.length;
  return isRefused && waiting.length > 0
    ? {
        code: EApiErrorCode.AccountUsedByPendingCashSource,
        mentions: [accountCode, ...namesOrCount(waiting, visibleCompanyIds)],
      }
    : null;
};

/**
 * 4d1 (QT-09 c): the sources that keep an account from having a child, active or waiting for the
 * CEO alike. One out of use, with nothing waiting, does not.
 */
export const findParentCashUse = (
  parentCode: string,
  sources: readonly IAccountCashSource[],
  visibleCompanyIds: ReadonlySet<string>,
): IAccountCashUse | null => {
  const blocking = sources.filter(
    (source) => source.status === CashSourceStatus.ACTIVE || isWaiting(source),
  );
  return blocking.length === 0
    ? null
    : {
        code: EApiErrorCode.AccountParentUsedByCashSource,
        mentions: [parentCode, ...namesOrCount(blocking, visibleCompanyIds)],
      };
};
