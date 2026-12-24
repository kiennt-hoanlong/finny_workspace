import { EAccountPostingBlock } from '@finny/shared';
import { IAccountUse } from '../accounts/account-usability.rules';

/** Why an old MISA account gives no Finny account (QT-30 f, FIN-13 UC 4.17 2e): one reason each. */
export const EMisaLookupMiss = {
  /** Not one of the 118 accounts: there is no row to keep a choice in either. */
  CodeUnknown: 'CODE_UNKNOWN',
  /** "Chưa có tài khoản Finny". */
  NoAccount: 'NO_ACCOUNT',
  ...EAccountPostingBlock,
} as const;

export type TMisaLookupMiss = (typeof EMisaLookupMiss)[keyof typeof EMisaLookupMiss];

export interface IFoundFinnyAccount {
  id: string;
  code: string;
  name: string;
}

export type TMisaLookupResult =
  { account: IFoundFinnyAccount; miss: null } | { account: null; miss: TMisaLookupMiss };

/** The account an entry goes to at the company of `chart`, the accounts it sees by id. */
export const lookUpRow = (
  row: { finnyAccountId: string | null } | undefined,
  chart: ReadonlyMap<string, IAccountUse>,
): TMisaLookupResult => {
  if (!row) {
    return { account: null, miss: EMisaLookupMiss.CodeUnknown };
  }
  // A row only points to shared accounts, which every company sees.
  const account = row.finnyAccountId === null ? undefined : chart.get(row.finnyAccountId);
  if (!account) {
    return { account: null, miss: EMisaLookupMiss.NoAccount };
  }
  return account.block === null
    ? { account: { id: account.id, code: account.code, name: account.name }, miss: null }
    : { account: null, miss: account.block };
};

/** Why a choice is not kept in the lookup. It may still serve the import at hand (3d, 2e). */
export const EMisaSaveRefusal = {
  /** FIN-13 UC 4.17 2s: an account of one company only (QT-04). */
  OwnAccount: 'OWN_ACCOUNT',
  CodeUnknown: 'CODE_UNKNOWN',
  /** FIN-13 QT-14b, or an account the company does not see. */
  AccountUnusable: 'ACCOUNT_UNUSABLE',
} as const;

export type TMisaSaveRefusal = (typeof EMisaSaveRefusal)[keyof typeof EMisaSaveRefusal];

export interface IMisaSaveRefusal {
  reason: TMisaSaveRefusal;
  /** The company of an own account, which the reminder of 2s names; `null` for the others. */
  companyName: string | null;
}

/** The row and the account to write, or why nothing is kept. */
export type TMisaSaveCheck<TRow> =
  { row: TRow; account: IAccountUse; refusal: null } | { refusal: IMisaSaveRefusal };

/** In the order of the diagram "Lưu lựa chọn vào bảng tra": an own account, then the code. */
export const checkSavedChoice = <TRow>(
  row: TRow | null,
  account: IAccountUse | undefined,
): TMisaSaveCheck<TRow> => {
  if (account && account.ownerName !== null) {
    return { refusal: { reason: EMisaSaveRefusal.OwnAccount, companyName: account.ownerName } };
  }
  if (row === null) {
    return { refusal: { reason: EMisaSaveRefusal.CodeUnknown, companyName: null } };
  }
  return account && account.block === null
    ? { row, account, refusal: null }
    : { refusal: { reason: EMisaSaveRefusal.AccountUnusable, companyName: null } };
};
