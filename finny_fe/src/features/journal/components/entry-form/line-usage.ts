import { dueDateCreditDaysField, hasDueDateField } from '@finny/shared';

import { readIsoDate } from '@mindra-ui';

import type { EAccountDueDateSource, IAccountView } from '@finny/shared';

import type { TEntrySideFormValues } from '../../form-schemas';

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
 * partners takes both. The due date goes by a source of its own: 411 has partners and no due date,
 * 1282 a due date and no partner. A row without an account uses nothing yet.
 */
export const getLineUsage = (account: IAccountView | undefined): ILineUsage =>
  account
    ? {
        partner: account.tracksPartner,
        employee: account.tracksPartner || account.requiresEmployee,
        department: account.requiresDepartment,
        expenseItem: account.requiresExpenseItem,
        fundSource: account.requiresCashSource,
        dueDate: hasDueDateField(account.dueDateSource),
      }
    : NO_USAGE;

/**
 * UC 4.2 bước 5: a new account empties the boxes it does not use and keeps the others. The same
 * for a row of "Từng dòng" and for a side of a pair.
 */
export const keepUsedBoxes = <TLine extends TEntrySideFormValues>(
  line: TLine,
  usage: ILineUsage,
): TLine => ({
  ...line,
  partner: usage.partner ? line.partner : null,
  employee: usage.employee ? line.employee : null,
  department: usage.department ? line.department : null,
  expenseItem: usage.expenseItem ? line.expenseItem : null,
  fundSource: usage.fundSource ? line.fundSource : null,
  dueDate: usage.dueDate ? line.dueDate : null,
});

/** Receivables from customers, for the rate "Ghi sổ" (QT-15 f), which still goes by number. */
export const RECEIVABLE_PREFIX = '131';
/** Accounts payable to suppliers. */
export const PAYABLE_PREFIX = '331';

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
 * The due date a partner brings to a row whose account auto-fills from credit days: the document
 * date plus the days the partner is given. `null` for manual, no source, no term, or without a real
 * document date.
 */
export const getDueDateOfPartner = (
  dueDateSource: EAccountDueDateSource | null,
  documentDate: string | null,
  partner: ICreditDays,
): string | null => {
  const field = dueDateCreditDaysField(dueDateSource);
  if (field === null) return null;
  const days = partner[field];
  const firstDay = readIsoDate(documentDate);
  return firstDay === null || days === null ? null : addDays(firstDay, days);
};

/** The side of a pair: its debit line or its credit line. */
export type TPairSide = 'debit' | 'credit';

/** Boxes of a pair edited in its row, as drawn (Figma 739:93758); the others are in its details. */
export const PAIR_ROW_BOXES = ['employee', 'fundSource', 'dueDate'] as const;

export type TPairRowBox = (typeof PAIR_ROW_BOXES)[number];

/** Bảng 4.2b order, the boxes of the details first as drawn. */
const PAIR_PANEL_ORDER: TLineUsageKey[] = [
  'partner',
  'department',
  'expenseItem',
  'employee',
  'fundSource',
  'dueDate',
];

/** The side whose box the row edits: the debit one when both sides use it. */
export const getRowSideOf = (
  box: TPairRowBox,
  debit: ILineUsage,
  credit: ILineUsage,
): TPairSide | null => {
  if (debit[box]) return 'debit';
  return credit[box] ? 'credit' : null;
};

/**
 * "Chi tiết bên Nợ", "Chi tiết bên Có": the boxes the account of the side uses, but those the row
 * already edits for it.
 */
export const getPanelBoxes = (
  side: TPairSide,
  debit: ILineUsage,
  credit: ILineUsage,
): TLineUsageKey[] => {
  const usage = side === 'debit' ? debit : credit;
  const isInRow = (box: TLineUsageKey): boolean =>
    PAIR_ROW_BOXES.some((rowBox) => rowBox === box && getRowSideOf(rowBox, debit, credit) === side);
  return PAIR_PANEL_ORDER.filter((box) => usage[box] && !isInRow(box));
};
