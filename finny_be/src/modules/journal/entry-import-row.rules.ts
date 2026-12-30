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
  findRowChoice,
  findSideAccount,
  IEntryImportAccounts,
  IEntryImportChoiceIndex,
  IEntryImportSideAsk,
  isOutsideLookup,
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
  sides: ISideChoice[];
  isAnswered: boolean;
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
  /** 2i. */
  reminders: TEntryImportReminder[];
  unused: IEntryImportUnusedCell[];
}

interface IRowSide extends ISideChoice {
  ask: IEntryImportSideAsk | null;
}

const { Debit, Credit } = EEntrySide;

const findRowSide = (
  row: IEntryImportRow,
  side: EEntrySide,
  catalogues: IEntryImportRowCatalogues,
  choices: IEntryImportChoiceIndex,
): IRowSide => {
  const cells = side === Debit ? row.debit : row.credit;
  const { account, ask } = findSideAccount(cells, catalogues);
  if (ask === null) {
    return { side, account, isChosen: false, ask };
  }
  const chosen = findAskedChoice(ask, { rowNo: row.rowNo, side }, choices, catalogues);
  return { side, account: chosen, isChosen: chosen !== null, ask };
};

/** 2e, 2g. */
const askForSide = ({ side, account, isChosen, ask }: IRowSide): IEntryImportRowAsk[] =>
  ask === null ? [] : [{ ...ask, sides: [{ side, account, isChosen }], isAnswered: isChosen }];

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
 * looks at the accounts the other questions gave, so an answer to one of them can raise it.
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
  const accountCode = findSameAccount(debit, credit, lineOf);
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
  return {
    row,
    currencyCode,
    lines: sides.map(lineOf).filter((line) => line !== null),
    asks: [...askForSide(debit), ...askForSide(credit), ...(ask === null ? [] : [ask])],
    reminders: findLookupReminders(row, catalogues),
    unused: findUnusedCells(row, ...sides, currencyCode),
  };
};
