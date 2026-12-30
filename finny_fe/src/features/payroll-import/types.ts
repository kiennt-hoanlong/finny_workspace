import type { EPayrollImportAccount, IJournalIssue, IPostedPayrollImport } from '@finny/shared';

/** What every action on an import takes: the import, and the version of it on screen. */
export interface IPayrollImportRef {
  id: string;
  version: number;
}

export interface ICancelPayrollImportVariables extends IPayrollImportRef {
  reason: string;
}

/** The account of each of "Tám ô tài khoản", by id. */
export type TPayrollImportAccountIds = Record<EPayrollImportAccount, string>;

/** What the "Nhập bảng lương" dialog holds. */
export interface IPayrollImportUpload {
  /** `YYYY-MM`. */
  salaryMonth: string;
  file: File;
  accounts: TPayrollImportAccountIds;
}

export interface ICreatePayrollImportVariables extends IPayrollImportUpload {
  /** One for as long as the dialog is open: the same upload sent again makes one import. */
  idempotencyKey: string;
}

/** "Đã kiểm, bỏ dấu" on a draft of an import. */
export interface IDismissPayrollMarkVariables {
  importId: string;
  entryId: string;
}

/** What "Ghi sổ lần nhập" left behind when drafts remain (UC 4.16, 5a): for the page to tell. */
export interface IPayrollPostOutcome {
  /** `null`: no draft could be posted. */
  posted: IPostedPayrollImport | null;
  /** Why the drafts left were not posted. */
  issues: IJournalIssue[];
}
