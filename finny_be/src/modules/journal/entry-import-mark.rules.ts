import { ACCOUNTING_CURRENCY, EJournalEntryStatus, TEntryImportParams } from '@finny/shared';
import { EntryImportMarkCode } from '@prisma/client';
import { takesExpenseItem, takesParty } from './entry-import-line.rules';
import { hasDueDate } from './journal-line.rules';
import type { IPostingAccount } from './ledger-catalog.service';

/** What an account asks of a line, as far as a mark goes. */
export type TMarkedAccount = Pick<
  IPostingAccount,
  | 'code'
  | 'tracksPartner'
  | 'requiresEmployee'
  | 'requiresCashSource'
  | 'requiresDepartment'
  | 'requiresExpenseItem'
  | 'requiresProject'
>;

/** The boxes of a line a file may have filled. */
export interface IMarkedLine {
  account: TMarkedAccount;
  partnerId: string | null;
  employeeId: string | null;
  fundSourceId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  /** Whether it has one: which one does not matter here. */
  dueDate: unknown;
}

export interface IMarkedEntry {
  status: EJournalEntryStatus;
  currencyCode: string;
  documentTypeId: string | null;
}

export interface ISavedImportMark {
  code: EntryImportMarkCode;
  params: TEntryImportParams;
  /** `null`: it is about the entry itself. */
  line: IMarkedLine | null;
  dismissedAt: Date | null;
}

const M = EntryImportMarkCode;

const DUE_DATE_CODES: readonly EntryImportMarkCode[] = [
  M.DUE_DATE_INVALID,
  M.DUE_DATE_BEFORE_DOCUMENT_DATE,
];

/**
 * Whether the box of a line is still empty, and its account still has that box. The codes that name
 * an account say nothing of another one put in its place since.
 */
const isLineOpen = (
  { code, params }: ISavedImportMark,
  line: IMarkedLine,
  { currencyCode }: IMarkedEntry,
): boolean => {
  const { account } = line;
  const isSameAccount = params.accountCode === account.code;
  const lacksFundSource = account.requiresCashSource && line.fundSourceId === null;
  switch (code) {
    case M.PARTY_UNUSABLE:
      return takesParty(account) && line.partnerId === null && line.employeeId === null;
    case M.EMPLOYEE_REQUIRED:
      return isSameAccount && account.requiresEmployee && line.employeeId === null;
    case M.FUND_SOURCE_UNUSABLE:
      return lacksFundSource;
    case M.FUND_SOURCE_OF_OTHER_ACCOUNT:
      return isSameAccount && lacksFundSource;
    case M.FUND_SOURCE_OF_OTHER_CURRENCY:
      return params.currencyCode === currencyCode && lacksFundSource;
    case M.DEPARTMENT_UNUSABLE:
      return account.requiresDepartment && line.departmentId === null;
    case M.EXPENSE_ITEM_UNUSABLE:
      return takesExpenseItem(account) && line.expenseItemId === null;
    case M.DUE_DATE_INVALID:
    case M.DUE_DATE_BEFORE_DOCUMENT_DATE:
      return hasDueDate(account.code) && line.dueDate === null;
    default:
      return false;
  }
};

/**
 * "Đánh dấu dòng thiếu": a mark goes by what its draft has now, not by what was done to it. It is
 * over once the box it is about is filled, or the entry is posted.
 */
export const isMarkStanding = (mark: ISavedImportMark, entry: IMarkedEntry): boolean => {
  if (entry.status !== EJournalEntryStatus.Draft || mark.dismissedAt !== null) {
    return false;
  }
  switch (mark.code) {
    case M.VOUCHER_TYPE_UNUSABLE:
      return entry.documentTypeId === null;
    case M.CURRENCY_UNUSABLE:
      return entry.currencyCode === ACCOUNTING_CURRENCY;
    default:
      return mark.line !== null && isLineOpen(mark, mark.line, entry);
  }
};

/** "Dòng bị đánh dấu vì hạn thanh toán sai không chặn ghi sổ": the posting works the date out. */
export const blocksPosting = ({ code }: Pick<ISavedImportMark, 'code'>): boolean =>
  !DUE_DATE_CODES.includes(code);

/**
 * "Đã kiểm, bỏ dấu": where the draft may be complete as it is, so that nothing in it would ever take
 * the mark off. The entry is one in dong indeed, or its account asks for no expense item.
 */
export const canDismissMark = ({ code, line }: Pick<ISavedImportMark, 'code' | 'line'>): boolean =>
  code === M.CURRENCY_UNUSABLE ||
  (code === M.EXPENSE_ITEM_UNUSABLE && line !== null && !line.account.requiresExpenseItem);
