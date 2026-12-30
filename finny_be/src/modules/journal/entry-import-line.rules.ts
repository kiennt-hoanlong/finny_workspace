import {
  ACCOUNTING_CURRENCY,
  EEntryImportMarkCode,
  EEntrySide,
  foldSearchText,
  isForeignCashAccount,
  normalizePartnerCode,
  takesForeignAmount,
  TEntryImportParams,
} from '@finny/shared';
import { IEntryImportRow, IEntryImportSideCells } from './entry-import-file.rules';
import { hasDueDate } from './journal-line.rules';
import type { ILineCashSource, IPostingAccount } from './ledger-catalog.service';

interface ICoded {
  id: string;
  code: string;
}

/**
 * What the cells of a file point to at the company, but for its accounts. A map has only what a new
 * line may name: a code it misses is not there, or no longer in use.
 */
export interface IEntryImportReferences {
  /** By a code the partner has or had, in capitals. A merged one leads to the one kept. */
  partners: ReadonlyMap<string, ICoded>;
  /** By code. Those who left too: what they were paid is still to be written down. */
  employees: ReadonlyMap<string, ICoded>;
  /** By code. */
  fundSources: ReadonlyMap<string, ILineCashSource>;
  /** By code. */
  departments: ReadonlyMap<string, ICoded>;
  /** By name, folded: FIN-02 keeps no two that fold alike. */
  expenseItems: ReadonlyMap<string, ICoded>;
  /** The codes of the currencies in use. */
  currencies: ReadonlySet<string>;
}

/** "Đánh dấu dòng thiếu", said of one line of the entry. */
export interface IEntryImportLineMark {
  code: EEntryImportMarkCode;
  params: TEntryImportParams;
}

/** A side of a row, its codes looked up: one line of the entry. */
export interface IEntryImportLine {
  side: EEntrySide;
  account: IPostingAccount;
  /** Of the old books; `null` when the file does not say. */
  misaAccountCode: string | null;
  partnerId: string | null;
  employeeId: string | null;
  departmentId: string | null;
  expenseItemId: string | null;
  fundSourceId: string | null;
  dueDate: string | null;
  /** `null` when its account, or the currency of its entry, has none; "0" for an empty cell. */
  foreignAmount: string | null;
  marks: IEntryImportLineMark[];
  /**
   * Its account, party and fund source: two sides with the same three cancel out (2h). A code that
   * leads nowhere stands for itself.
   */
  key: string;
}

/** The accounts a project gathers its cost on: they take an expense item whether or not they ask. */
const PROJECT_COST_ACCOUNTS: readonly string[] = ['154', '621', '622', '632'];

// The boxes of an entry typed by hand, account by account: a row fills no other.
export const takesParty = ({
  tracksPartner,
  requiresEmployee,
}: Pick<IPostingAccount, 'tracksPartner' | 'requiresEmployee'>): boolean =>
  tracksPartner || requiresEmployee;

export const takesExpenseItem = ({
  code,
  requiresExpenseItem,
  requiresProject,
}: Pick<IPostingAccount, 'code' | 'requiresExpenseItem' | 'requiresProject'>): boolean =>
  requiresExpenseItem ||
  requiresProject ||
  PROJECT_COST_ACCOUNTS.some((prefix) => code.startsWith(prefix));

/** What a box takes of its cell, or why it stays empty. */
interface IFilledBox {
  value: string | null;
  mark: IEntryImportLineMark | null;
}

const EMPTY_BOX: IFilledBox = { value: null, mark: null };

const M = EEntryImportMarkCode;

const lacks = (code: EEntryImportMarkCode, params: TEntryImportParams = {}): IFilledBox => ({
  value: null,
  mark: { code, params },
});

const takes = (value: string): IFilledBox => ({ value, mark: null });

interface IFilledParty extends IFilledBox {
  isEmployee: boolean;
}

/** 2n, 2o. An account that asks for an employee takes nobody else, tracking partners or not. */
const fillParty = (
  { partyCode }: IEntryImportSideCells,
  side: EEntrySide,
  account: IPostingAccount,
  { partners, employees }: IEntryImportReferences,
): IFilledParty => {
  const { code: accountCode, requiresEmployee } = account;
  if (!takesParty(account)) {
    return { ...EMPTY_BOX, isEmployee: false };
  }
  if (partyCode === '') {
    const code = requiresEmployee ? M.EmployeeMissing : M.PartyMissing;
    return { ...lacks(code, { accountCode, side }), isEmployee: false };
  }
  const partner = requiresEmployee ? undefined : partners.get(normalizePartnerCode(partyCode));
  const party = partner ?? employees.get(partyCode);
  if (party !== undefined) {
    return { ...takes(party.id), isEmployee: party !== partner };
  }
  return {
    ...(requiresEmployee
      ? lacks(M.EmployeeRequired, { accountCode })
      : lacks(M.PartyUnusable, { partyCode })),
    isEmployee: false,
  };
};

/**
 * 2n, 2o. An entry in dong only because the file names no currency in use keeps the fund source of
 * its foreign cash: it is the right one once the accountant has set the currency.
 */
const fillFundSource = (
  { fundSourceCode }: IEntryImportSideCells,
  side: EEntrySide,
  account: IPostingAccount,
  { entryCurrency, references }: { entryCurrency: string; references: IEntryImportReferences },
): IFilledBox => {
  const { id: accountId, code: accountCode, parentIds, requiresCashSource } = account;
  if (!requiresCashSource) {
    return EMPTY_BOX;
  }
  if (fundSourceCode === '') {
    return lacks(M.FundSourceMissing, { accountCode, side });
  }
  const fundSource = references.fundSources.get(fundSourceCode);
  if (fundSource === undefined) {
    return lacks(M.FundSourceUnusable, { fundSourceCode });
  }
  if (![accountId, ...parentIds].includes(fundSource.accountId)) {
    return lacks(M.FundSourceOfOtherAccount, { fundSourceCode, accountCode });
  }
  const currencies = [ACCOUNTING_CURRENCY, entryCurrency];
  const isCurrencyToCome = entryCurrency === ACCOUNTING_CURRENCY && isForeignCashAccount(account);
  return currencies.includes(fundSource.currencyCode) || isCurrencyToCome
    ? takes(fundSource.id)
    : lacks(M.FundSourceOfOtherCurrency, {
        fundSourceCode,
        fundSourceCurrency: fundSource.currencyCode,
        currencyCode: entryCurrency,
      });
};

/** 2n, 2o. */
const fillDepartment = (
  { departmentCode }: IEntryImportRow,
  { code: accountCode, requiresDepartment }: IPostingAccount,
  { departments }: IEntryImportReferences,
): IFilledBox => {
  if (!requiresDepartment) {
    return EMPTY_BOX;
  }
  if (departmentCode === '') {
    return lacks(M.DepartmentMissing, { accountCode });
  }
  const department = departments.get(departmentCode);
  return department ? takes(department.id) : lacks(M.DepartmentUnusable, { departmentCode });
};

/**
 * 2n, 2o. An account that asks for a project takes its expense item in the draft: the file has no
 * column for the project that goes with it.
 */
const fillExpenseItem = (
  { expenseItemName: name }: IEntryImportRow,
  account: IPostingAccount,
  { expenseItems }: IEntryImportReferences,
): IFilledBox => {
  if (!takesExpenseItem(account)) {
    return EMPTY_BOX;
  }
  if (name === '') {
    return account.requiresExpenseItem
      ? lacks(M.ExpenseItemMissing, { accountCode: account.code })
      : EMPTY_BOX;
  }
  const expenseItem = expenseItems.get(foldSearchText(name));
  return expenseItem ? takes(expenseItem.id) : lacks(M.ExpenseItemUnusable, { name });
};

/** 2r. */
const fillDueDate = (
  { dueDate, documentDate }: IEntryImportRow,
  { code: accountCode }: IPostingAccount,
): IFilledBox => {
  if (!hasDueDate(accountCode) || dueDate.text === '') {
    return EMPTY_BOX;
  }
  if (dueDate.value === null) {
    return lacks(M.DueDateInvalid);
  }
  return documentDate.value !== null && dueDate.value < documentDate.value
    ? lacks(M.DueDateBeforeDocumentDate, {
        dueDate: dueDate.value,
        documentDate: documentDate.value,
      })
    : takes(dueDate.value);
};

/** 2p: foreign cash, and the file says dong or nothing. A currency not in use is said of the row. */
const findDongMark = (
  { currencyCode, isCurrencyGiven }: IEntryImportRow,
  account: IPostingAccount,
): IEntryImportLineMark | null =>
  currencyCode === ACCOUNTING_CURRENCY && isForeignCashAccount(account)
    ? {
        code: isCurrencyGiven ? M.CurrencyIsDong : M.CurrencyMissing,
        params: { accountCode: account.code },
      }
    : null;

/** The currency of the entry of a row: dong when the one it names is not in use (2p). */
export const entryCurrencyOf = (
  { currencyCode }: IEntryImportRow,
  { currencies }: IEntryImportReferences,
): string => (currencies.has(currencyCode) ? currencyCode : ACCOUNTING_CURRENCY);

/** The line a side of a row makes on an account, with what the accountant still has to complete. */
export const composeImportLine = (
  row: IEntryImportRow,
  side: EEntrySide,
  account: IPostingAccount,
  references: IEntryImportReferences,
): IEntryImportLine => {
  const cells = side === EEntrySide.Debit ? row.debit : row.credit;
  const entryCurrency = entryCurrencyOf(row, references);
  const party = fillParty(cells, side, account, references);
  const fundSource = fillFundSource(cells, side, account, { entryCurrency, references });
  const department = fillDepartment(row, account, references);
  const expenseItem = fillExpenseItem(row, account, references);
  const dueDate = fillDueDate(row, account);
  const marks = [party, fundSource, department, expenseItem, dueDate].map(({ mark }) => mark);
  const hasForeignAmount = entryCurrency !== ACCOUNTING_CURRENCY && takesForeignAmount(account);
  return {
    side,
    account,
    misaAccountCode: cells.misaAccountCode === '' ? null : cells.misaAccountCode,
    partnerId: party.isEmployee ? null : party.value,
    employeeId: party.isEmployee ? party.value : null,
    departmentId: department.value,
    expenseItemId: expenseItem.value,
    fundSourceId: fundSource.value,
    dueDate: dueDate.value,
    foreignAmount: hasForeignAmount ? (row.foreignAmount.value ?? '0') : null,
    marks: [...marks, findDongMark(row, account)].filter((mark) => mark !== null),
    key: JSON.stringify([
      account.id,
      takesParty(account) ? (party.value ?? cells.partyCode) : '',
      account.requiresCashSource ? (fundSource.value ?? cells.fundSourceCode) : '',
    ]),
  };
};
