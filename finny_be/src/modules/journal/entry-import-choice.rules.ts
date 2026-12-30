import { EEntryImportUnkeptReason, EEntrySide, IEntryImportUnkeptChoice } from '@finny/shared';
import { EMisaLookupMiss, TMisaLookupResult } from '../misa-accounts/misa-account-lookup.rules';
import { IEntryImportChoiceIndex } from './entry-import-account.rules';
import { IEntryImportDocument } from './entry-import-document.rules';
import { IEntryImportCheckedRow } from './entry-import-row.rules';
import type { IPostingAccount } from './ledger-catalog.service';

/** A choice the lookup table is to keep. */
export interface IEntryImportLookupChoice {
  misaAccountCode: string;
  accountId: string;
}

export interface IEntryImportLookupChoices {
  kept: IEntryImportLookupChoice[];
  unkept: IEntryImportUnkeptChoice[];
}

/** The table as it is, and the accounts it does not take. */
export interface IEntryImportLookupTable {
  lookup: ReadonlyMap<string, TMisaLookupResult>;
  /** The company of an own account, by its id. */
  ownerNames: ReadonlyMap<string, string>;
}

/**
 * The accounts chosen for an old one: after 2e, in the place of that of the table, or after 2g and 2h
 * on a row that names it too.
 */
const readChoices = ({ row, asks, matches }: IEntryImportCheckedRow): [string, IPostingAccount][] =>
  [...asks.flatMap(({ sides }) => sides), ...matches.map(({ side }) => side)]
    // 2h shows both sides, of which one may stay as it was.
    .filter(({ isChosen }) => isChosen)
    .flatMap(({ side, account }): [string, IPostingAccount][] => {
      const { misaAccountCode } = side === EEntrySide.Debit ? row.debit : row.credit;
      return account === null || misaAccountCode === '' ? [] : [[misaAccountCode, account]];
    });

/**
 * Why the table does not keep the account chosen for an old one. An account of one company is said
 * to be so whatever else holds (2s); the table keeps an account in use, which one file is no reason
 * to change.
 */
const findUnkeptReason = (
  account: IPostingAccount,
  found: TMisaLookupResult | undefined,
  isOwn: boolean,
): EEntryImportUnkeptReason | null => {
  if (isOwn) {
    return EEntryImportUnkeptReason.OwnAccount;
  }
  if (found === undefined || found.miss === EMisaLookupMiss.CodeUnknown) {
    return EEntryImportUnkeptReason.CodeUnknown;
  }
  return found.account !== null && found.account.id !== account.id
    ? EEntryImportUnkeptReason.LookupKept
    : null;
};

/**
 * "Lưu vào bảng tra": the choices the table can keep, and those it cannot, by old account. The table
 * has one account for each, so rows that were given different ones leave it as it is. A choice made
 * for a document that is left out in the end was made all the same. With the box unticked there is
 * nothing to save, nor to say.
 */
export const sortLookupChoices = (
  documents: readonly IEntryImportDocument[],
  { lookup, ownerNames }: IEntryImportLookupTable,
  { isLookupSaved }: Pick<IEntryImportChoiceIndex, 'isLookupSaved'>,
): IEntryImportLookupChoices => {
  if (!isLookupSaved) {
    return { kept: [], unkept: [] };
  }
  const chosen = new Map<string, Map<string, IPostingAccount>>();
  for (const [misaAccountCode, account] of documents.flatMap(({ rows }) =>
    rows.flatMap(readChoices),
  )) {
    chosen.set(misaAccountCode, new Map(chosen.get(misaAccountCode)).set(account.id, account));
  }
  const sorted: IEntryImportLookupChoices = { kept: [], unkept: [] };
  for (const misaAccountCode of [...chosen.keys()].sort()) {
    const [account, other] = [...(chosen.get(misaAccountCode)?.values() ?? [])];
    if (account === undefined) continue;
    if (other !== undefined) {
      sorted.unkept.push({
        reason: EEntryImportUnkeptReason.ChoicesDiffer,
        misaAccountCode,
        accountCode: null,
        companyName: null,
      });
      continue;
    }
    const found = lookup.get(misaAccountCode);
    const companyName = ownerNames.get(account.id) ?? null;
    const reason = findUnkeptReason(account, found, companyName !== null);
    if (reason !== null) {
      sorted.unkept.push({ reason, misaAccountCode, accountCode: account.code, companyName });
    } else if (found?.account?.id !== account.id) {
      sorted.kept.push({ misaAccountCode, accountId: account.id });
    }
  }
  return sorted;
};
