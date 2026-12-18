import type { IAccountView } from '@finny/shared';

import type { TEntryLineFormValues } from '../../form-schemas';

/** The boxes of a row its account uses (Bảng 4.2b rows 4 to 9 and 16). */
export interface ILineUsage {
  partner: boolean;
  employee: boolean;
  department: boolean;
  expenseItem: boolean;
  fundSource: boolean;
  dueDate: boolean;
}

export type TLineUsageKey = keyof ILineUsage;

const NO_USAGE: ILineUsage = {
  partner: false,
  employee: false,
  department: false,
  expenseItem: false,
  fundSource: false,
  dueDate: false,
};

/**
 * QT-12 to QT-14a: who the amount is of is a partner or an employee, so an account that tracks
 * partners takes both; the due date goes with them. A row without an account uses nothing yet.
 */
export const getLineUsage = (account: IAccountView | undefined): ILineUsage =>
  account
    ? {
        partner: account.tracksPartner,
        employee: account.tracksPartner || account.requiresEmployee,
        department: account.requiresDepartment,
        expenseItem: account.requiresExpenseItem,
        fundSource: account.requiresCashSource,
        dueDate: account.tracksPartner,
      }
    : NO_USAGE;

/** UC 4.2 bước 5: a new account empties the boxes it does not use and keeps the others. */
export const keepUsedBoxes = (
  line: TEntryLineFormValues,
  usage: ILineUsage,
): TEntryLineFormValues => ({
  ...line,
  partner: usage.partner ? line.partner : null,
  employee: usage.employee ? line.employee : null,
  department: usage.department ? line.department : null,
  expenseItem: usage.expenseItem ? line.expenseItem : null,
  fundSource: usage.fundSource ? line.fundSource : null,
  dueDate: usage.dueDate ? line.dueDate : null,
});

/** Accounts whose due date is filled from the days of credit of the partner (Bảng 4.2b row 16). */
const RECEIVABLE_PREFIX = '131';
const PAYABLE_PREFIX = '331';

interface ICreditDays {
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
}

const addDays = (day: string, days: number): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/**
 * The due date a partner brings to a row of 131 or 331: the document date plus the days the
 * partner is given. `null` where the partner sets no term, or the row is of another account.
 */
export const getDueDateOfPartner = (
  accountCode: string,
  documentDate: string | null,
  partner: ICreditDays,
): string | null => {
  const getDays = (): number | null => {
    if (accountCode.startsWith(RECEIVABLE_PREFIX)) return partner.receivableCreditDays;
    if (accountCode.startsWith(PAYABLE_PREFIX)) return partner.payableCreditDays;
    return null;
  };
  const days = getDays();
  return documentDate === null || days === null ? null : addDays(documentDate, days);
};
