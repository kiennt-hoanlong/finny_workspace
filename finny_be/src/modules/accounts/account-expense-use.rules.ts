import { EApiErrorCode, EExpenseItemStatus } from '@finny/shared';
import { IAccountCashUse } from './account-cash-use.rules';

/** An expense item suggesting the account, as the rule reads it. */
export interface IAccountExpenseItem {
  code: string;
  status: EExpenseItemStatus;
}

/**
 * UC 4.2 nhánh 1c: an account an active expense item suggests is not stopped. Expense items are
 * shared by the group, so every one is named. A deletion is left to the foreign key, which answers
 * 3a for any item.
 */
export const findExpenseItemUse = (
  accountCode: string,
  items: readonly IAccountExpenseItem[],
): IAccountCashUse | null => {
  const active = items.filter((item) => item.status === EExpenseItemStatus.Active);
  return active.length > 0
    ? {
        code: EApiErrorCode.AccountUsedByExpenseItem,
        mentions: [accountCode, ...active.map((item) => item.code)],
      }
    : null;
};
