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

/**
 * QT-77, the buttons of `composeAllowedActions`: an entry made by hand of the normal kind is
 * duplicated whatever its status; it is made again ("Lập lại bút toán đúng") once reversed or
 * cancelled. A reversal and the entries of a payroll import are never copied.
 */
export const isCopyAllowed = (copyKind: EJournalEntryCopyKind, source: ICopySource): boolean => {
  const isManualNormal =
    source.origin === EJournalEntryOrigin.Manual && source.kind === EJournalEntryKind.Normal;
  if (copyKind === EJournalEntryCopyKind.Duplicate) {
    return isManualNormal;
  }
  return (
    isManualNormal &&
    (source.status === EJournalEntryStatus.Reversed ||
      source.status === EJournalEntryStatus.Cancelled)
  );
};

/** The fields of a line a copy empties when what they name is no longer in use. */
type TClearableField = Exclude<TLineReferenceField, 'accountId'>;

type TClearableRef = keyof Pick<
  TJournalEntryCopyLine,
  'partner' | 'employee' | 'department' | 'expenseItem' | 'project' | 'projectItem' | 'fundSource'
>;

/** Each field with the reference of the line it names, in the order of the line's columns. */
const CLEARABLE: readonly (readonly [TClearableField, TClearableRef])[] = [
  ['partnerId', 'partner'],
  ['employeeId', 'employee'],
  ['departmentId', 'department'],
  ['expenseItemId', 'expenseItem'],
  ['projectId', 'project'],
  ['projectItemId', 'projectItem'],
  ['fundSourceId', 'fundSource'],
];

const idOf = (ref: ICodedRef | null): string | null => ref?.id ?? null;

/**
 * QT-77 a: a copied line keeps its dimensions, except those no longer in use at the company, which
 * the form shows empty and names (`clearedFields`). A sub-item goes with its project. The account
 * stays whatever its state: a line has one, and the form refuses one out of use.
 */
export const clearUnusableReferences = (
  line: TJournalEntryCopyLine,
  references: ILineReferences,
): { line: TJournalEntryCopyLine; cleared: TClearableField[] } => {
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
  const cleared = CLEARABLE.filter(([field]) => flagged.has(field));
  return {
    line: cleared.reduce((copy, [, ref]) => ({ ...copy, [ref]: null }), line),
    cleared: cleared.map(([field]) => field),
  };
};

interface ICopyCurrencyContext {
  entryCurrency: string;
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
