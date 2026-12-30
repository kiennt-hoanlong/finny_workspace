import {
  EAccountCatalogue,
  EApiErrorCode,
  ECatalogStatus,
  EEntryLineRole,
  EExpenseItemStatus,
  IAccountCatalogueUse,
} from '@finny/shared';
import { CashSourceStatus } from '@prisma/client';
import { IAccountCashSource, IAccountCashUse } from './account-cash-use.rules';

interface ICatalogueEntry<TStatus> {
  code: string;
  name: string;
  status: TStatus;
}

/** What points at an account in the catalogues that keep it in use, whatever its status. */
export interface IAccountCatalogueFacts {
  expenseItems: readonly ICatalogueEntry<EExpenseItemStatus>[];
  sampleEntries: readonly ICatalogueEntry<ECatalogStatus>[];
  /** At any company. */
  cashSources: readonly IAccountCashSource[];
}

const namesOf = (entries: readonly { code: string; name: string }[]) =>
  entries.map(({ code, name }) => ({ code, name }));

/**
 * UC 4.2 nhánh 1c: the entries in use that keep an account from being stopped, every catalogue at
 * once. Expense items and sample entries are shared by the group, so every one is named; a cash
 * source of a company the viewer has no View at is only counted (QT-01). A deletion is left to the
 * foreign keys (3a).
 */
export const findCatalogueUses = (
  { expenseItems, sampleEntries, cashSources }: IAccountCatalogueFacts,
  visibleCompanyIds: ReadonlySet<string>,
): IAccountCatalogueUse[] => {
  const items = expenseItems.filter(({ status }) => status === EExpenseItemStatus.Active);
  const entries = sampleEntries.filter(({ status }) => status === ECatalogStatus.Active);
  const sources = cashSources.filter(({ status }) => status === CashSourceStatus.ACTIVE);
  const seen = sources.filter(({ companyId }) => visibleCompanyIds.has(companyId));
  return [
    { code: EAccountCatalogue.ExpenseItem, count: items.length, entries: namesOf(items) },
    { code: EAccountCatalogue.SampleEntry, count: entries.length, entries: namesOf(entries) },
    { code: EAccountCatalogue.CashSource, count: sources.length, entries: namesOf(seen) },
  ].filter(({ count }) => count > 0);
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
