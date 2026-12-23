import { EApiErrorCode, ECatalogStatus, EEntryLineRole } from '@finny/shared';
import { IAccountCashUse } from './account-cash-use.rules';

/** A sample entry with a line on the account, as the rule reads it. */
export interface IAccountSampleEntry {
  code: string;
  status: ECatalogStatus;
}

/**
 * UC 4.2 nhánh 1c: an account a line of an active sample entry uses is not stopped. Sample entries
 * are shared by the group, so every one is named. A deletion is left to the foreign key (3a).
 */
export const findSampleEntryUse = (
  accountCode: string,
  entries: readonly IAccountSampleEntry[],
): IAccountCashUse | null => {
  const active = entries.filter((entry) => entry.status === ECatalogStatus.Active);
  return active.length > 0
    ? {
        code: EApiErrorCode.AccountUsedBySampleEntry,
        mentions: [accountCode, ...active.map((entry) => entry.code)],
      }
    : null;
};

/** A default account row on the account, as the rule reads it. */
export interface IAccountDefaultRow {
  /** `null`: shared by the group. */
  companyId: string | null;
  /** `null`: any voucher type. */
  voucherTypeName: string | null;
  lineRole: EEntryLineRole;
  status: ECatalogStatus;
}

/**
 * UC 4.2 nhánh 1c: an account an active default account row uses is not stopped. A row of a
 * company the viewer has no View at is not named: then the rows are only counted (QT-01).
 */
export const findDefaultAccountUse = (
  accountCode: string,
  rows: readonly IAccountDefaultRow[],
  visibleCompanyIds: ReadonlySet<string>,
): IAccountCashUse | null => {
  const active = rows.filter((row) => row.status === ECatalogStatus.Active);
  if (active.length === 0) {
    return null;
  }
  const isEverySeen = active.every(
    (row) => row.companyId === null || visibleCompanyIds.has(row.companyId),
  );
  return {
    code: EApiErrorCode.AccountUsedByDefaultAccount,
    mentions: [
      accountCode,
      ...(isEverySeen
        ? active.map((row) => `${row.voucherTypeName ?? ''}|${row.lineRole}`)
        : [String(active.length)]),
    ],
  };
};
