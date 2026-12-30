import { dueDateCreditDaysField, hasDueDateField, PROJECT_COST_ITEM_CODE } from '@finny/shared';

import { readIsoDate } from '@mindra-ui';

import type { EAccountDueDateSource, IAccountView, ICodedRef } from '@finny/shared';

import type { TEntrySideFormValues, TSavedLine } from '../../form-schemas';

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
 * The accounts the cost of a project is gathered on. A line names its project through its expense
 * item, so they take one whether or not FIN-02 makes them ask for it (quy-tac, "Hạng mục chi phí và
 * dự án trên dòng").
 */
const PROJECT_COST_PREFIXES = ['154', '621', '622', '632'];

const asksForExpenseItem = (account: IAccountView): boolean =>
  account.requiresExpenseItem || account.requiresProject;

const takesExpenseItem = (account: IAccountView): boolean =>
  asksForExpenseItem(account) ||
  PROJECT_COST_PREFIXES.some((prefix) => account.code.startsWith(prefix));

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
        expenseItem: takesExpenseItem(account),
        fundSource: account.requiresCashSource,
        dueDate: hasDueDateField(account.dueDateSource),
      }
    : NO_USAGE;

/**
 * The boxes a row shows: those its account uses. Before it has one, the partner alone, who brings
 * it (UC 4.2, "Khi, Thì"). `account`: what the chart says of `chosen`, if it takes a line still. A
 * line in the books, `saved`, has its due date to correct where it takes none any more.
 */
export const getShownBoxes = (
  chosen: ICodedRef | null,
  account: IAccountView | undefined,
  saved: TSavedLine | null = null,
): ILineUsage => {
  if (chosen === null) return { ...NO_USAGE, partner: true };
  const usage = getLineUsage(account);
  return saved?.dueAccountId === chosen.id ? { ...usage, dueDate: true } : usage;
};

/** Whether a box of the row has to be filled before the entry is posted: its account asks for it. */
export const isAskedFor = (box: TLineUsageKey, account: IAccountView | undefined): boolean => {
  if (account === undefined) return false;
  return box === 'expenseItem' ? asksForExpenseItem(account) : box !== 'dueDate';
};

/** "Chi phí cho dự án": the one expense item whose lines name a project (field 7). */
export const isProjectCost = (expenseItem: Pick<ICodedRef, 'code'> | null): boolean =>
  expenseItem?.code === PROJECT_COST_ITEM_CODE;

/** What says whether the cost of a line is deductible: its item, or the sub-item of a project. */
export const getCostItem = <TItem extends Pick<ICodedRef, 'code'>>({
  expenseItem,
  projectItem,
}: {
  expenseItem: TItem | null;
  projectItem: TItem | null;
}): TItem | null => (isProjectCost(expenseItem) ? projectItem : expenseItem);

/** A line lets go of its project with the expense item that asked for one. */
export const dropStrayProject = <TLine extends TEntrySideFormValues>(line: TLine): TLine =>
  isProjectCost(line.expenseItem) ? line : { ...line, project: null, projectItem: null };

/**
 * UC 4.2 bước 5: a new account empties the boxes it does not use and keeps the others. The same
 * for a row of "Từng dòng" and for a side of a pair.
 */
export const keepUsedBoxes = <TLine extends TEntrySideFormValues>(
  line: TLine,
  usage: ILineUsage,
): TLine =>
  dropStrayProject({
    ...line,
    partner: usage.partner ? line.partner : null,
    employee: usage.employee ? line.employee : null,
    department: usage.department ? line.department : null,
    expenseItem: usage.expenseItem ? line.expenseItem : null,
    fundSource: usage.fundSource ? line.fundSource : null,
    dueDate: usage.dueDate ? line.dueDate : null,
    dueDateBasis: usage.dueDate ? line.dueDateBasis : null,
  });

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

/** Where a pair keeps the account of each side. */
export const ACCOUNT_OF_SIDE = { debit: 'debitAccount', credit: 'creditAccount' } as const;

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
