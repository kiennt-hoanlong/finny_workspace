/**
 * What the page of a partner shows besides the partner itself (FIN-03 UC 4.3 step 1): its aliases,
 * where it and its old codes come from, and the requests to change its code. Each is read by itself.
 */
import type { EPartnerCodeChangeStatus, ICodedRef, IPartnerBankAccount } from './partner';
import type { IUserRef } from './user';

/** "Nguồn sinh" (step 5): how the partner came by an alias. */
export const EPartnerAliasSource = {
  /** "Dùng đối tác này": the name someone typed before choosing the partner. */
  Used: 'USED',
  /** "Gộp": a name of a partner merged into it (QT-14 d). */
  Merged: 'MERGED',
  /** "Đổi tên": the name it had before (QT-26 c). */
  Renamed: 'RENAMED',
} as const;

export type EPartnerAliasSource = (typeof EPartnerAliasSource)[keyof typeof EPartnerAliasSource];

/** A row of "Tên gọi khác", newest first. Only an alias of source `USED` is taken off by hand. */
export interface IPartnerAlias {
  id: string;
  name: string;
  source: EPartnerAliasSource;
  createdBy: IUserRef;
  createdAt: string;
}

/** The import that added the partner: "Nhập Excel (DanhBaDoiTac-MISA.xlsx, 05/01/2027)". */
export interface IPartnerImportOrigin {
  id: string;
  /** The file, or the outside system of a sync run. */
  name: string;
  createdAt: string;
}

/**
 * A code the partner is still found by. One of the two links says where it comes from; without
 * either, it is the code of an Excel row "Dùng đối tác này" was chosen for (QT-22 b), the only kind
 * taken off by hand (UC 4.3 step 7).
 */
export interface IPartnerOldCode {
  code: string;
  /** The approved request that replaced it (QT-25 b), a row of "Yêu cầu đổi mã". */
  codeChangeId: string | null;
  /** The partner merged into this one, which keeps it (QT-14 a). */
  mergedPartner: ICodedRef | null;
}

/** "Nguồn tạo" and "Mã cũ" of "Thông tin chung". */
export interface IPartnerProvenance {
  /** `null` unless an import added the partner. */
  importedFrom: IPartnerImportOrigin | null;
  /**
   * Those of its code changes, newest first, then those of the partners merged into it, then those
   * of Excel rows, newest first.
   */
  oldCodes: IPartnerOldCode[];
}

/** What "Sửa đối tác" asks about the partner besides its fields. */
export interface IPartnerUsage {
  /**
   * An entry in the books names it, or one merged into it ("Đối tác đã có chứng từ ghi sổ"): some
   * edits need a reason then (QT-26 a, b).
   */
  hasPostedEntry: boolean;
}

/**
 * What adding and changing a bank account answer. The CEOs are told at once of an account added to
 * a partner in the books, and of another default one (QT-27.3 a): "Đã báo Tổng giám đốc".
 */
export interface ISavedPartnerBankAccount extends IPartnerBankAccount, IPartnerUsage {}

/** A row of "Yêu cầu đổi mã", newest first. Its request is read by `id` (UC 4.10). */
export interface IPartnerCodeChangeSummary {
  id: string;
  oldCode: string;
  newCode: string;
  submittedBy: IUserRef;
  submittedAt: string;
  status: EPartnerCodeChangeStatus;
}
