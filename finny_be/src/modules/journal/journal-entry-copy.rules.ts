import {
  computeBookDong,
  EJournalEntryCopyKind,
  EJournalEntryKind,
  EJournalEntryOrigin,
  EJournalEntryStatus,
  ICodedRef,
  takesForeignAmount,
  TJournalEntryCopyLine,
} from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { isPaidAtBookRate } from './journal-book-rate.rules';
import { findReferenceIssues, TLineReferenceField } from './journal-issue.reference.rules';
import { normalizeCurrency } from './journal-line.rules';
import type { ILineReferences, IPostingAccount } from './ledger-catalog.service';

/** What decides whether an entry may be copied. */
export interface ICopySource {
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  origin: EJournalEntryOrigin;
}

/** The copy is an entry made by hand either way: it keeps nothing of the file (UC 4.16, 4.17). */
const COPIED_ORIGINS: readonly EJournalEntryOrigin[] = [
  EJournalEntryOrigin.Manual,
  EJournalEntryOrigin.PayrollImport,
  EJournalEntryOrigin.EntryImport,
];

/**
 * QT-77, the buttons of `composeAllowedActions`: an entry of the normal kind made by hand, or of a
 * payroll file or one of the old MISA books, is duplicated whatever its status; it is made again
 * ("Lập lại bút toán đúng") once reversed or cancelled. A reversal is never copied.
 */
export const isCopyAllowed = (
  copyKind: EJournalEntryCopyKind,
  { status, kind, origin }: ICopySource,
): boolean => {
  const isCopied = kind === EJournalEntryKind.Normal && COPIED_ORIGINS.includes(origin);
  if (copyKind === EJournalEntryCopyKind.Duplicate) {
    return isCopied;
  }
  return (
    isCopied &&
    (status === EJournalEntryStatus.Reversed || status === EJournalEntryStatus.Cancelled)
  );
};

type TClearableRef = keyof Pick<
  TJournalEntryCopyLine,
  | 'account'
  | 'partner'
  | 'employee'
  | 'department'
  | 'expenseItem'
  | 'project'
  | 'projectItem'
  | 'fundSource'
>;

/** Each field with the reference of the line it names, in the order of the line's columns. */
const CLEARABLE: readonly (readonly [TLineReferenceField, TClearableRef])[] = [
  ['accountId', 'account'],
  ['partnerId', 'partner'],
  ['employeeId', 'employee'],
  ['departmentId', 'department'],
  ['expenseItemId', 'expenseItem'],
  ['projectId', 'project'],
  ['projectItemId', 'projectItem'],
  ['fundSourceId', 'fundSource'],
];

const idOf = (ref: ICodedRef | null): string | null => ref?.id ?? null;

/** A line as the entry has it: its account is there, whatever has become of it since. */
export type TCopiedLine = TJournalEntryCopyLine & { account: ICodedRef };

interface ICopiedReferences {
  /** The account of the line as it is today; `undefined` when the company sees it no more. */
  account: IPostingAccount | undefined;
  references: ILineReferences;
}

/**
 * QT-77 a: a copied line keeps its account and its dimensions, except those no longer in use at the
 * company, which the form shows empty and names (`clearedFields`). A sub-item goes with its project.
 */
export const clearUnusableReferences = (
  line: TCopiedLine,
  { account, references }: ICopiedReferences,
): { line: TJournalEntryCopyLine; cleared: TLineReferenceField[] } => {
  const issues = findReferenceIssues({
    line: {
      accountId: line.account.id,
      partnerId: idOf(line.partner),
      employeeId: idOf(line.employee),
      departmentId: idOf(line.department),
      expenseItemId: idOf(line.expenseItem),
      projectId: idOf(line.project),
      projectItemId: idOf(line.projectItem),
      fundSourceId: idOf(line.fundSource),
    },
    references,
    savedLine: undefined,
    isDraft: true,
  });
  const flagged = new Set(issues.map(({ field }) => field));
  if (flagged.has('projectId') && line.projectItem !== null) {
    flagged.add('projectItemId');
  }
  // An employee is never stopped, only resigned. A line may still name one, chosen again on purpose.
  const employee = line.employee && references.employees.get(line.employee.id);
  if (employee?.status === EmployeeStatus.RESIGNED) {
    flagged.add('employeeId');
  }
  // QT-14b: out of use, locked, or divided into accounts below it since.
  if (account === undefined || account.block !== null) {
    flagged.add('accountId');
  }
  const cleared = CLEARABLE.filter(([field]) => flagged.has(field));
  return {
    line: cleared.reduce<TJournalEntryCopyLine>(
      (copy, [, ref]) => ({ ...copy, [ref]: null }),
      line,
    ),
    cleared: cleared.map(([field]) => field),
  };
};

interface ICopyCurrencyContext {
  entryCurrency: string;
  /** The account the line was written to, also where the form is to choose another. */
  account: IPostingAccount | undefined;
  /** The book rate of its fund source today; `null` when there is none to fill it in at. */
  bookRate: string | null;
}

/**
 * "Nhân bản" and "Lập lại" keep the two amounts of a line, except where it pays foreign currency
 * out at "Ghi sổ": its dong are filled in again at the book rate of today, or left empty without
 * one. Every rate follows the amounts.
 */
export const refillCurrency = (
  line: TJournalEntryCopyLine,
  { entryCurrency, account, bookRate }: ICopyCurrencyContext,
): TJournalEntryCopyLine => {
  const { foreignAmount } = line;
  const isRefilled = foreignAmount !== null && isPaidAtBookRate(line, account);
  const refilled = isRefilled
    ? { ...line, credit: bookRate === null ? 0 : computeBookDong(foreignAmount, bookRate) }
    : line;
  return {
    ...refilled,
    ...normalizeCurrency(refilled, {
      entryCurrency,
      tracksForeignCurrency: account !== undefined && takesForeignAmount(account),
    }),
    rateOverrideReason: null,
  };
};
