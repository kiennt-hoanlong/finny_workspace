import { EEntryImportAskCode, EEntrySide, IEntryImportChoices } from '@finny/shared';
import type { TMisaLookupResult } from '../misa-accounts/misa-account-lookup.rules';
import { IEntryImportSideCells } from './entry-import-file.rules';
import type { IPostingAccount } from './ledger-catalog.service';

/** The accounts a file and the choices made for it name, as they are at the company. */
export interface IEntryImportAccounts {
  /** By id: those of the lookup table and those chosen, and the ones below. */
  accounts: ReadonlyMap<string, IPostingAccount>;
  /** By code: those the file gives itself. */
  accountsByCode: ReadonlyMap<string, IPostingAccount>;
  /** "Bảng tra tài khoản MISA cũ", by old account. */
  lookup: ReadonlyMap<string, TMisaLookupResult>;
}

/** The choices of "màn hình kiểm", each to be found by what it was made for. */
export interface IEntryImportChoiceIndex {
  /** By old account. */
  ofMisaAccount: ReadonlyMap<string, string>;
  /** By the Finny account of the file. */
  ofAccount: ReadonlyMap<string, string>;
  /** By row, then by side. */
  ofRow: ReadonlyMap<number, ReadonlyMap<EEntrySide, string>>;
  /** 2k: the draft that takes the rows, by the first of them. */
  mergeOf: ReadonlyMap<number, string>;
  isLookupSaved: boolean;
}

/** Of two choices for one thing the last one stands. */
export const indexEntryImportChoices = ({
  misaAccounts,
  accounts,
  rows,
  merges,
  isLookupSaved,
}: IEntryImportChoices): IEntryImportChoiceIndex => {
  const ofRow = new Map<number, Map<EEntrySide, string>>();
  for (const { rowNo, side, accountId } of rows) {
    ofRow.set(rowNo, new Map(ofRow.get(rowNo)).set(side, accountId));
  }
  return {
    ofMisaAccount: new Map(misaAccounts.map((made) => [made.misaAccountCode, made.accountId])),
    ofAccount: new Map(accounts.map((made) => [made.accountCode, made.accountId])),
    ofRow,
    mergeOf: new Map(merges.map(({ rowNo, journalEntryId }) => [rowNo, journalEntryId])),
    isLookupSaved,
  };
};

/** What the account of a side is missing: 2e and 2g, before any choice. */
export interface IEntryImportSideAsk {
  code: Exclude<EEntryImportAskCode, typeof EEntryImportAskCode.SameAccount>;
  /** The old account (2e), or the Finny account of the file (2g); `null` for an empty old account. */
  accountCode: string | null;
  /** 2g: what to choose instead, when an account below the one given takes a line. */
  suggestedCode: string | null;
}

export type TEntryImportSideAccount =
  | {
      account: IPostingAccount;
      ask: null;
      /** The old account it is that of in the lookup table; `null` when the file gives it itself. */
      matchedCode: string | null;
    }
  | { account: null; ask: IEntryImportSideAsk; matchedCode: null };

const ask = (
  code: IEntryImportSideAsk['code'],
  accountCode: string | null,
  suggestedCode: string | null = null,
): TEntryImportSideAccount => ({
  account: null,
  ask: { code, accountCode, suggestedCode },
  matchedCode: null,
});

/** An account a line may be written to: the lowest one, in use, not locked. */
const usable = (account: IPostingAccount | undefined): IPostingAccount | null =>
  account?.block === null ? account : null;

/** The account the file gives a side, itself or by the lookup table; or what it asks for. */
export const findSideAccount = (
  { accountCode, misaAccountCode }: IEntryImportSideCells,
  { accounts, accountsByCode, lookup }: IEntryImportAccounts,
): TEntryImportSideAccount => {
  if (accountCode !== '') {
    const typed = accountsByCode.get(accountCode);
    const account = usable(typed);
    return account === null
      ? ask(EEntryImportAskCode.AccountUnusable, accountCode, typed?.substituteCode)
      : { account, ask: null, matchedCode: null };
  }
  if (misaAccountCode === '') {
    return ask(EEntryImportAskCode.MisaAccountMissing, null);
  }
  const found = lookup.get(misaAccountCode)?.account;
  const account = usable(found ? accounts.get(found.id) : undefined);
  return account === null
    ? ask(EEntryImportAskCode.MisaAccountUnmapped, misaAccountCode)
    : { account, ask: null, matchedCode: misaAccountCode };
};

/** 2i: the file gives an account the lookup table does not give for the old one beside it. */
export const isOutsideLookup = (
  { accountCode, misaAccountCode }: IEntryImportSideCells,
  { accountsByCode, lookup }: IEntryImportAccounts,
): boolean => {
  const typed = usable(accountsByCode.get(accountCode));
  return (
    typed !== null &&
    misaAccountCode !== '' &&
    lookup.get(misaAccountCode)?.account?.id !== typed.id
  );
};

/** A place of a row an account is chosen for. */
export interface IEntryImportSidePlace {
  rowNo: number;
  side: EEntrySide;
}

/** The account chosen for one side of one row; one that takes no line any more is not chosen. */
export const findRowChoice = (
  { rowNo, side }: IEntryImportSidePlace,
  { ofRow }: IEntryImportChoiceIndex,
  { accounts }: IEntryImportAccounts,
): IPostingAccount | null => usable(accounts.get(ofRow.get(rowNo)?.get(side) ?? ''));

const findCodeChoice = (
  { code, accountCode }: IEntryImportSideAsk,
  { ofMisaAccount, ofAccount }: IEntryImportChoiceIndex,
): string | undefined => {
  // An empty old account says nothing of the rows that have it: each has its own choice.
  if (accountCode === null) return undefined;
  const choices = code === EEntryImportAskCode.AccountUnusable ? ofAccount : ofMisaAccount;
  return choices.get(accountCode);
};

/** 2e, 2g: the account chosen for all the rows that ask the same. `null` until one is. */
export const findAskedChoice = (
  asked: IEntryImportSideAsk,
  choices: IEntryImportChoiceIndex,
  { accounts }: IEntryImportAccounts,
): IPostingAccount | null => usable(accounts.get(findCodeChoice(asked, choices) ?? ''));

/** 1426-q1: the account chosen for an old one in the place of that of the lookup table. */
export const findMatchedChoice = (
  misaAccountCode: string,
  { ofMisaAccount }: IEntryImportChoiceIndex,
  { accounts }: IEntryImportAccounts,
): IPostingAccount | null => usable(accounts.get(ofMisaAccount.get(misaAccountCode) ?? ''));
