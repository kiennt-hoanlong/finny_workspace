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

/**
 * UC 4.2 nhánh 1c and issue #19: an account a cash source uses, at any company, is not stopped;
 * one a source waiting for the CEO uses is neither stopped nor deleted. Sources of a company the
 * viewer has no View at are only counted. A deletion with an active source is left to the foreign
 * key, which answers 3a.
 */
export const findCashSourceUse = (
  accountCode: string,
  sources: readonly IAccountCashSource[],
  visibleCompanyIds: ReadonlySet<string>,
  isDeactivation: boolean,
): IAccountCashUse | null => {
  const pending = sources.filter(
    (source) => source.status === CashSourceStatus.PENDING || source.hasPendingReactivation,
  );
  if (pending.length > 0) {
    return {
      code: EApiErrorCode.AccountUsedByPendingCashSource,
      mentions: [accountCode, ...namesOrCount(pending, visibleCompanyIds)],
    };
  }
  const active = sources.filter((source) => source.status === CashSourceStatus.ACTIVE);
  if (isDeactivation && active.length > 0) {
    return {
      code: EApiErrorCode.AccountUsedByCashSource,
      mentions: [accountCode, ...namesOrCount(active, visibleCompanyIds)],
    };
  }
  return null;
};
