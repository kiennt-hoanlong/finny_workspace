/**
 * FIN-03 UC 4.9: partners are merged one pair at a time, from a merge suggestion ("đề xuất gộp").
 * The system or a user suggests a pair; an accountant or chief accountant of the working company
 * confirms it, choosing the partner to keep, or rejects it (QT-13, QT-23). Nothing changes until
 * then.
 */
import type { EPartnerStatus, ICodedRef, IPartner, IPartnerBankAccount } from './partner';
import type { EPartnerDuplicateSignal } from './partner-duplicate';
import type { IUserRef } from './user';

/** QT-38. */
export const PARTNER_MERGE_REJECT_REASON_MAX_LENGTH = 1000;
/** QT-38. */
export const PARTNER_MERGE_VERIFICATION_NOTE_MAX_LENGTH = 1000;

export const EPartnerMergeSuggestionStatus = {
  /** "Chờ xác nhận". */
  Pending: 'PENDING',
  /** Confirmed: one partner of the pair was merged into the other. */
  Merged: 'MERGED',
  /** "Từ chối": by an accountant, or by the system when a partner of the pair was merged elsewhere. */
  Rejected: 'REJECTED',
} as const;

export type EPartnerMergeSuggestionStatus =
  (typeof EPartnerMergeSuggestionStatus)[keyof typeof EPartnerMergeSuggestionStatus];

/** How the suggestion came about (QT-23 b). */
export const EPartnerMergeSuggestionOrigin = {
  /** The nightly scan, or the scan after a partner was edited. */
  SystemScan: 'SYSTEM_SCAN',
  /** "Đề xuất gộp" on a partner's page. */
  UserSuggested: 'USER_SUGGESTED',
  /**
   * Someone chose "Không phải, thêm đối tác mới" beside a duplicate hint. Someone not an accountant
   * leaves it waiting (QT-22 f); an accountant's choice remembers the pair at once (e): the
   * suggestion is then REJECTED by them, without a reason.
   */
  CreatedDespiteHint: 'CREATED_DESPITE_HINT',
} as const;

export type EPartnerMergeSuggestionOrigin =
  (typeof EPartnerMergeSuggestionOrigin)[keyof typeof EPartnerMergeSuggestionOrigin];

/** A field both partners fill in, with different values (QT-13.2 a). */
export const EPartnerIdentityField = {
  TaxCode: 'TAX_CODE',
  IdentityNo: 'IDENTITY_NO',
} as const;

export type EPartnerIdentityField =
  (typeof EPartnerIdentityField)[keyof typeof EPartnerIdentityField];

/** A partner of a suggestion, in the list. */
export interface IPartnerMergeSuggestionPartnerRef extends ICodedRef {
  status: EPartnerStatus;
}

/** One row of the list of suggestions. */
export interface IPartnerMergeSuggestionSummary {
  id: string;
  /**
   * The partner the suggestion started from: the one whose page it was made on, the one just
   * created, or for the system scan the one created later.
   */
  first: IPartnerMergeSuggestionPartnerRef;
  second: IPartnerMergeSuggestionPartnerRef;
  /**
   * The QT-21 signals the pair shared when the suggestion was made, strongest first. Empty for a
   * pair a user put together that shares none: the column "Căn cứ" is then blank (UC 4.9 step 1).
   */
  signals: EPartnerDuplicateSignal[];
  /**
   * Both partners are marked as the same company of the group, which counts as one tax code
   * (QT-06 c): "Căn cứ" says so beside that signal.
   */
  sharesInternalCompany: boolean;
  origin: EPartnerMergeSuggestionOrigin;
  /** `null`: the system scan. */
  createdBy: IUserRef | null;
  createdAt: string;
  status: EPartnerMergeSuggestionStatus;
}

/**
 * What a partner has open at one of our companies: a line of "Công nợ hiện tại", and of the warning
 * of "Ngừng dùng" (QT-11.1 b, c). The amounts show only where the caller holds the accountant or
 * chief accountant role; with another role the line names the company, and whether a balance or only
 * drafts are open there. The companies where the caller holds no role come as a single line without
 * a company: "Đối tác còn công nợ hoặc chứng từ chưa ghi sổ ở pháp nhân khác trong nhóm".
 */
export interface IPartnerCompanyBalance {
  company: ICodedRef | null;
  /** A balance is open there, not only drafts; `null` without a company. */
  hasBalance: boolean | null;
  /** VND, the accounts where the partner stands on the debit side, together; `null` where hidden. */
  receivable: number | null;
  /** VND, the accounts where it stands on the credit side, never set off; `null` where hidden. */
  payable: number | null;
  /** Vouchers with the partner not posted yet; `null` where hidden. */
  unpostedVoucherCount: number | null;
}

export interface IPartnerVoucherCount {
  /** The name of the voucher type; `null`: drafts that have none yet. */
  voucherType: string | null;
  count: number;
}

/** What merging a partner into the other one of its pair would do (UC 4.9 step 2). */
export interface IPartnerMergeImpact {
  /** The unposted vouchers that would move to the partner kept, by voucher type. */
  unpostedVouchers: IPartnerVoucherCount[];
  /** The posted vouchers that would keep this partner (QT-13.4 a). */
  postedVoucherCount: number;
  /** This partner's name and aliases that would become aliases of the partner kept. */
  aliasesAdded: string[];
}

/** A partner on the compare page, as it is now. */
export interface IPartnerMergeSide {
  partner: IPartner;
  bankAccounts: IPartnerBankAccount[];
  /** Empty: nothing open at any company ("Không có"). */
  balances: IPartnerCompanyBalance[];
  /**
   * If this partner is the one merged, the other being kept. Both sides carry it, so the page
   * follows the accountant's choice without asking the server.
   */
  ifMerged: IPartnerMergeImpact;
}

/** How a suggestion was closed. */
export interface IPartnerMergeDecision {
  /** `null`: closed by the system, a partner of the pair having been merged elsewhere (QT-13.6 b). */
  decidedBy: IUserRef | null;
  decidedAt: string;
  /**
   * Rejected by a person: the reason (QT-23 d). `null` also when an accountant chose "Không phải,
   * thêm đối tác mới", origin CREATED_DESPITE_HINT: the pair was remembered without one (QT-22 e).
   */
  rejectReason: string | null;
  /** Rejected by the system: the partner kept by that other merge, "Đối tác đã gộp vào DT00125". */
  mergedElsewhereInto: ICodedRef | null;
  /** Confirmed: the partner kept, and the one merged into it. */
  kept: ICodedRef | null;
  merged: ICodedRef | null;
  /** Confirmed: the unposted vouchers moved, "chuyển 2 chứng từ chưa ghi sổ". */
  movedVoucherCount: number | null;
  /** Confirmed despite an identity mismatch (QT-13.2 d). */
  verificationNote: string | null;
  /**
   * Confirmed: the companies of the MISA reminder (QT-13.7 c), "Nhớ gộp bên MISA của Hoàn Long:
   * DT00131 vào DT00125", shown once to the accountant who confirmed. Empty otherwise.
   */
  misaCompanies: ICodedRef[];
}

/** What the caller may do with the suggestion now. The server checks again on each command. */
export interface IPartnerMergeSuggestionViewer {
  /**
   * The suggestion waits, and the caller holds the accountant or chief accountant role at the
   * working company, which is active (QT-19 f).
   */
  canDecide: boolean;
}

/** A suggestion as its compare page shows it. Creating, confirming and rejecting answer with it. */
export interface IPartnerMergeSuggestion extends Omit<
  IPartnerMergeSuggestionSummary,
  'first' | 'second'
> {
  first: IPartnerMergeSide;
  second: IPartnerMergeSide;
  /** The partner created first: chosen beforehand as the one to keep; the accountant may change it. */
  suggestedKeepId: string;
  /** Confirming needs a verification note when this is not empty (QT-13.2). */
  identityMismatches: EPartnerIdentityField[];
  /** The two differ in "Công ty trong nhóm": confirming is blocked, rejecting is not (QT-13.1 b). */
  isBlockedByInternalCompany: boolean;
  /** `null` while the suggestion waits. */
  decision: IPartnerMergeDecision | null;
  viewer: IPartnerMergeSuggestionViewer;
}

/**
 * `GET /partner-merge-suggestions`: those waiting oldest first; of another status, or of every one,
 * newest first (UC 4.1 step 7).
 */
export interface IPartnerMergeSuggestionListQuery {
  page?: number;
  limit?: number;
  /** Part of the code or the name of either partner, its case and Vietnamese marks ignored. */
  q?: string;
  /** Left out: every status. */
  status?: EPartnerMergeSuggestionStatus;
}

/** The body of `POST /partner-merge-suggestions`: a pair, in any order. */
export interface ICreatePartnerMergeSuggestionInput {
  /** The partner whose page the suggestion is made on. */
  firstPartnerId: string;
  secondPartnerId: string;
}

/**
 * The answer of `POST /partner-merge-suggestions`. A pair that already has a suggestion waiting
 * gets that one back with `isExisting`, and no second one is made (UC 4.9 1d).
 */
export interface ICreatePartnerMergeSuggestionResult {
  suggestion: IPartnerMergeSuggestion;
  isExisting: boolean;
}

/** The body of `POST /partner-merge-suggestions/:id/confirm`. */
export interface IConfirmPartnerMergeInput {
  /** One of the pair: the other one is merged into it. */
  keepPartnerId: string;
  /** The code of the partner merged, as the accountant typed it (UC 4.9 3c). */
  typedCode: string;
  /** Required when `identityMismatches` is not empty (UC 4.9 3b). */
  verificationNote?: string;
}

/** The body of `POST /partner-merge-suggestions/:id/reject`. */
export interface IRejectPartnerMergeSuggestionInput {
  reason: string;
}

/**
 * The page of a suggestion in the web application, which notices of a merge link to (QT-13.7). It
 * follows the router of finny_fe: `catalogs/partners/merge-suggestions/:suggestionId`.
 */
export const partnerMergeSuggestionPagePath = (suggestionId: string): string =>
  `/catalogs/partners/merge-suggestions/${encodeURIComponent(suggestionId)}`;
