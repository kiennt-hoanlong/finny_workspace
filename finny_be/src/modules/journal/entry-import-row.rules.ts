import {
  ACCOUNTING_CURRENCY,
  EEntryImportAskCode,
  EEntryImportColumn,
  EEntryImportReminderCode,
  EEntrySide,
  takesForeignAmount,
  TEntryImportReminder,
} from '@finny/shared';
import {
  findAskedChoice,
  findMatchedChoice,
  findRowChoice,
  findSideAccount,
  IEntryImportAccounts,
  IEntryImportChoiceIndex,
  IEntryImportSideAsk,
  isOutsideLookup,
  TEntryImportSideAccount,
} from './entry-import-account.rules';
import { IEntryImportRow } from './entry-import-file.rules';
import {
  composeImportLine,
  entryCurrencyOf,
  IEntryImportLine,
  IEntryImportReferences,
  takesExpenseItem,
  takesParty,
} from './entry-import-line.rules';
import { hasDueDate } from './journal-line.rules';
import type { IPostingAccount } from './ledger-catalog.service';

export interface IEntryImportRowCatalogues extends IEntryImportAccounts, IEntryImportReferences {}

/** A side of a row, and the account it goes to with the choices made: `null` until there is one. */
interface ISideChoice {
  side: EEntrySide;
  account: IPostingAccount | null;
  /** On "màn hình kiểm", and not given by the file or by the lookup table. */
  isChosen: boolean;
}

/** A question a row asks on "màn hình kiểm". */
export interface IEntryImportRowAsk {
  code: EEntryImportAskCode;
  /** The old account (2e), the Finny account of the file (2g), that of both sides (2h). */
  accountCode: string | null;
  suggestedCode: string | null;
  /** The one chosen for all the rows that ask the same; `null` for 2h, asked of this row alone. */
  account: IPostingAccount | null;
  sides: ISideChoice[];
  isAnswered: boolean;
}

/** A side whose old account the lookup table has a Finny one for (1426-q1). */
export interface IEntryImportRowMatch {
  misaAccountCode: string;
  /** Of the table, or chosen in its place for all the rows of the old account. */
  account: IPostingAccount;
  side: ISideChoice;
}

/** What a row says in a box none of its accounts uses. */
export interface IEntryImportUnusedCell {
  column: EEntryImportColumn;
  accountCodes: string[];
  value: string;
}

/** A row with its accounts and codes looked up. */
export interface IEntryImportCheckedRow {
  row: IEntryImportRow;
  currencyCode: string;
  /** The debit, then the credit; one whose account is still asked for is missing. */
  lines: IEntryImportLine[];
  asks: IEntryImportRowAsk[];
  matches: IEntryImportRowMatch[];
  /** 2i, and a cell both sides take (1426-q5). */
  reminders: TEntryImportReminder[];
  unused: IEntryImportUnusedCell[];
}

interface IRowSide extends ISideChoice {
  ask: IEntryImportSideAsk | null;
  matchedCode: string | null;
  /** The account but for what was chosen for this row alone. */
  shared: IPostingAccount | null;
}

const { Debit, Credit } = EEntrySide;

/** The account chosen for all the rows that ask the same, or that have the same old account. */
const findChoiceForAll = (
  { ask, matchedCode }: TEntryImportSideAccount,
  choices: IEntryImportChoiceIndex,
  accounts: IEntryImportAccounts,
): IPostingAccount | null => {
  if (matchedCode !== null) {
    return findMatchedChoice(matchedCode, choices, accounts);
  }
  return ask === null ? null : findAskedChoice(ask, choices, accounts);
};

const findRowSide = (
  row: IEntryImportRow,
  side: EEntrySide,
  catalogues: IEntryImportRowCatalogues,
  choices: IEntryImportChoiceIndex,
): IRowSide => {
  const cells = side === Debit ? row.debit : row.credit;
  const found = findSideAccount(cells, catalogues);
  const { account: given, ask, matchedCode } = found;
  if (ask === null && matchedCode === null) {
    // The file gives it itself: a choice for the others of its old account is not for it (1426-q2).
    return { side, account: given, shared: given, isChosen: false, ask, matchedCode };
  }
  const chosenForAll = findChoiceForAll(found, choices, catalogues);
  const chosenAlone = findRowChoice({ rowNo: row.rowNo, side }, choices, catalogues);
  const shared = chosenForAll ?? given;
  const isChosen = (chosenAlone ?? chosenForAll) !== null;
  return { side, account: chosenAlone ?? shared, shared, isChosen, ask, matchedCode };
};

/** 2e, 2g. */
const askForSide = (rowSide: IRowSide): IEntryImportRowAsk[] => {
  const { side, account, shared, isChosen, ask } = rowSide;
  return ask === null
    ? []
    : [
        {
          ...ask,
          account: shared,
          sides: [{ side, account, isChosen }],
          isAnswered: account !== null,
        },
      ];
};

const matchOfSide = (rowSide: IRowSide): IEntryImportRowMatch[] => {
  const { side, account, shared, isChosen, matchedCode } = rowSide;
  return matchedCode === null || shared === null
    ? []
    : [{ misaAccountCode: matchedCode, account: shared, side: { side, account, isChosen } }];
};

type TLineOf = (side: ISideChoice) => IEntryImportLine | null;

/** 2h: a debit and a credit of one account, one party and one fund source move nothing. */
const findSameAccount = (
  debit: ISideChoice,
  credit: ISideChoice,
  lineOf: TLineOf,
): string | null => {
  const [first, second] = [lineOf(debit), lineOf(credit)];
  return first !== null && first.key === second?.key ? first.account.code : null;
};

/**
 * 2h, and the accounts of the row after it: chosen for this row alone, on one side or on both. It
 * looks at the accounts the other questions gave, so an answer to one of them can raise it. Raised by
 * those of all the rows, it is still told once this row has another: an answer does not take its
 * question off the screen.
 */
const settleSameAccount = (
  { rowNo }: IEntryImportRow,
  [debit, credit]: readonly [IRowSide, IRowSide],
  lineOf: TLineOf,
  {
    catalogues,
    choices,
  }: { catalogues: IEntryImportRowCatalogues; choices: IEntryImportChoiceIndex },
): { sides: [ISideChoice, ISideChoice]; ask: IEntryImportRowAsk | null } => {
  const shareOf = (rowSide: IRowSide): ISideChoice => ({ ...rowSide, account: rowSide.shared });
  const accountCode =
    findSameAccount(shareOf(debit), shareOf(credit), lineOf) ??
    findSameAccount(debit, credit, lineOf);
  if (accountCode === null) {
    return { sides: [debit, credit], ask: null };
  }
  const choose = ({ side, account }: IRowSide): ISideChoice => {
    const chosen = findRowChoice({ rowNo, side }, choices, catalogues);
    return { side, account: chosen ?? account, isChosen: chosen !== null };
  };
  const sides: [ISideChoice, ISideChoice] = [choose(debit), choose(credit)];
  return {
    sides,
    ask: {
      code: EEntryImportAskCode.SameAccount,
      accountCode,
      suggestedCode: null,
      account: null,
      sides,
      isAnswered: findSameAccount(...sides, lineOf) === null,
    },
  };
};

/** 2i. */
const findLookupReminders = (
  { rowNo, debit, credit }: IEntryImportRow,
  catalogues: IEntryImportRowCatalogues,
): TEntryImportReminder[] =>
  [debit, credit]
    .filter((cells) => isOutsideLookup(cells, catalogues))
    .map(({ accountCode, misaAccountCode }) => ({
      rowNo,
      code: EEntryImportReminderCode.AccountNotInLookup,
      params: { accountCode, misaAccountCode },
    }));

/**
 * 1426-q5: the department, or the expense item, both sides were given: the one that gives the money
 * and the one that gets it may well have one each, and the file has a single cell for them.
 */
const findSharedCellReminders = (
  { rowNo, departmentCode, expenseItemName }: IEntryImportRow,
  lines: readonly IEntryImportLine[],
): TEntryImportReminder[] => {
  const [debit, credit] = lines;
  if (debit === undefined || credit === undefined) {
    return [];
  }
  const accounts = {
    debitAccountCode: debit.account.code,
    creditAccountCode: credit.account.code,
  };
  const isOnBoth = (box: 'departmentId' | 'expenseItemId'): boolean =>
    debit[box] !== null && credit[box] !== null;
  return [
    ...(isOnBoth('departmentId')
      ? [
          {
            rowNo,
            code: EEntryImportReminderCode.DepartmentOnBothSides,
            params: { ...accounts, departmentCode },
          },
        ]
      : []),
    ...(isOnBoth('expenseItemId')
      ? [
          {
            rowNo,
            code: EEntryImportReminderCode.ExpenseItemOnBothSides,
            params: { ...accounts, name: expenseItemName },
          },
        ]
      : []),
  ];
};

/** A cell, and the accounts that may use it: those of its side, or of both. */
interface ICellUse {
  column: EEntryImportColumn;
  value: string;
  accounts: readonly (IPostingAccount | null)[];
  isUsedBy: (account: IPostingAccount) => boolean;
}

const isZero = (value: string | null): boolean => value === '0';

/**
 * The cells the entry does not take, for its accounts have no such box. Nothing is said of a side
 * whose account is not known yet: it may be the one that uses it.
 */
const findUnusedCells = (
  row: IEntryImportRow,
  { account: debit }: ISideChoice,
  { account: credit }: ISideChoice,
  currencyCode: string,
): IEntryImportUnusedCell[] => {
  const both = [debit, credit];
  const asksForCashSource = ({ requiresCashSource }: IPostingAccount): boolean =>
    requiresCashSource;
  const cells: ICellUse[] = [
    {
      column: EEntryImportColumn.DebitParty,
      value: row.debit.partyCode,
      accounts: [debit],
      isUsedBy: takesParty,
    },
    {
      column: EEntryImportColumn.CreditParty,
      value: row.credit.partyCode,
      accounts: [credit],
      isUsedBy: takesParty,
    },
    {
      column: EEntryImportColumn.DebitFundSource,
      value: row.debit.fundSourceCode,
      accounts: [debit],
      isUsedBy: asksForCashSource,
    },
    {
      column: EEntryImportColumn.CreditFundSource,
      value: row.credit.fundSourceCode,
      accounts: [credit],
      isUsedBy: asksForCashSource,
    },
    {
      column: EEntryImportColumn.Department,
      value: row.departmentCode,
      accounts: both,
      isUsedBy: ({ requiresDepartment }) => requiresDepartment,
    },
    {
      column: EEntryImportColumn.ExpenseItem,
      value: row.expenseItemName,
      accounts: both,
      isUsedBy: takesExpenseItem,
    },
    {
      column: EEntryImportColumn.DueDate,
      value: row.dueDate.text,
      accounts: both,
      isUsedBy: ({ code }) => hasDueDate(code),
    },
    {
      column: EEntryImportColumn.ForeignAmount,
      value: isZero(row.foreignAmount.value) ? '' : row.foreignAmount.text,
      // In dong no line has one, whatever its account.
      accounts: currencyCode === ACCOUNTING_CURRENCY ? [] : both,
      isUsedBy: takesForeignAmount,
    },
  ];
  return cells
    .filter(
      ({ value, accounts, isUsedBy }) =>
        value !== '' && accounts.every((account) => account !== null && !isUsedBy(account)),
    )
    .map(({ column, value, accounts }) => ({
      column,
      value,
      accountCodes: [...new Set(accounts.flatMap((account) => (account ? [account.code] : [])))],
    }));
};

/** Looks up the accounts of a row, then what its other cells mean on them (2e to 2i, 2n to 2r). */
export const checkImportRow = (
  row: IEntryImportRow,
  catalogues: IEntryImportRowCatalogues,
  choices: IEntryImportChoiceIndex,
): IEntryImportCheckedRow => {
  const lineOf: TLineOf = ({ side, account }) =>
    account === null ? null : composeImportLine(row, side, account, catalogues);
  const debit = findRowSide(row, Debit, catalogues, choices);
  const credit = findRowSide(row, Credit, catalogues, choices);
  const { sides, ask } = settleSameAccount(row, [debit, credit], lineOf, { catalogues, choices });
  const currencyCode = entryCurrencyOf(row, catalogues);
  const lines = sides.map(lineOf).filter((line) => line !== null);
  return {
    row,
    currencyCode,
    lines,
    asks: [...askForSide(debit), ...askForSide(credit), ...(ask === null ? [] : [ask])],
    matches: [...matchOfSide(debit), ...matchOfSide(credit)],
    reminders: [...findLookupReminders(row, catalogues), ...findSharedCellReminders(row, lines)],
    unused: findUnusedCells(row, ...sides, currencyCode),
  };
};
