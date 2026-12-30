import { foldSearchText } from './text';

/**
 * "Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6): one row for each account of the old MISA books
 * (Circular 133), looking up the Finny account its entries go to. Shared by the whole group.
 */

/** The filter over the list (bước 2). */
export const EMisaAccountFilter = {
  All: 'ALL',
  /** "Chưa có tài khoản Finny" (QT-30 d). */
  Missing: 'MISSING',
  /** "Đã sửa": somebody chose the account, here or while typing in old entries (QT-30 e, g). */
  Edited: 'EDITED',
} as const;

export type EMisaAccountFilter = (typeof EMisaAccountFilter)[keyof typeof EMisaAccountFilter];

/** FIN-02 mục 2.3 dòng 7. */
export const MISA_ACCOUNT_PAGE_SIZE = 50;

export const MISA_ACCOUNT_QUERY_MAX_LENGTH = 100;

/** Of the code of an old account, in the table and on a line made out of an Excel file. */
export const MISA_ACCOUNT_CODE_MAX_LENGTH = 20;

/** The Finny account a row gives, by its code and its name of today. */
export interface IMisaAccountTarget {
  id: string;
  code: string;
  name: string;
}

export interface IMisaAccount {
  id: string;
  code: string;
  name: string;
  /** `null`: "Chưa có tài khoản Finny". */
  finnyAccount: IMisaAccountTarget | null;
  /** Who changed the row last, and when; both `null` while it is as seeded. */
  editedBy: { id: string; name: string } | null;
  editedAt: string | null;
  updatedAt: string;
}

export interface IMisaAccountListFilter {
  /** Part of the code or name of either account, case and marks ignored. */
  q?: string;
  /** Left out: every row. */
  show?: EMisaAccountFilter;
}

export interface IUpdateMisaAccountInput {
  /** `null` is refused (ngoại lệ 3b): a row is never emptied. */
  finnyAccountId: string | null;
  /** The `updatedAt` the form read: another save in between refuses this one. */
  expectedUpdatedAt: string;
}

/** "Xuất ra Excel" (bước 5): the head of the file and the rows under the filter. */
export interface IMisaAccountExport {
  companyName: string;
  exportedAt: string;
  exportedBy: string;
  rows: IMisaAccount[];
}

interface IFilterableMisaAccount {
  code: string;
  name: string;
  finnyAccount: { code: string; name: string } | null;
  editedAt: Date | string | null;
}

/**
 * The rows a filter shows (bước 2), in the order given. The page and the export both use it, so
 * the file holds exactly the rows on screen.
 */
export const filterMisaAccounts = <T extends IFilterableMisaAccount>(
  rows: readonly T[],
  { q = '', show = EMisaAccountFilter.All }: IMisaAccountListFilter,
): T[] => {
  const folded = foldSearchText(q);
  return rows.filter(({ code, name, finnyAccount, editedAt }) => {
    if (show === EMisaAccountFilter.Missing && finnyAccount !== null) return false;
    if (show === EMisaAccountFilter.Edited && editedAt === null) return false;
    return [code, name, finnyAccount?.code ?? '', finnyAccount?.name ?? ''].some((text) =>
      foldSearchText(text).includes(folded),
    );
  });
};
