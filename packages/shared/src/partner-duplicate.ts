/**
 * FIN-03 QT-21: the partners of the directory that what someone types in may duplicate. The same
 * suggestions show wherever a partner is typed in (the partner form, quick create, an import, a
 * sync) and the same signals explain a merge suggestion.
 */
import type { EPartnerKind, EPartnerStatus, ICodedRef } from './partner';

/**
 * Ours: the most suggestions `POST /partners/duplicate-suggestions` answers with, strongest first.
 * A short name can look like hundreds of partners; the dialog shows the closest ones.
 */
export const PARTNER_DUPLICATE_SUGGESTIONS_MAX = 20;

/**
 * The signals of QT-21 b, declared strongest first. Phone and email are one signal there but are
 * named apart, as the "Khớp theo" column names them apart (QT-21 d).
 */
export const EPartnerDuplicateSignal = {
  TaxCode: 'TAX_CODE',
  /** Số giấy tờ, compared with the other ID numbers too (QT-13.3 f). */
  IdentityNo: 'IDENTITY_NO',
  BankAccount: 'BANK_ACCOUNT',
  /** The normalized name, or an alias, is the same. */
  SameName: 'SAME_NAME',
  /** The normalized name, or an alias, is close. */
  SimilarName: 'SIMILAR_NAME',
  Phone: 'PHONE',
  Email: 'EMAIL',
} as const;

export type EPartnerDuplicateSignal =
  (typeof EPartnerDuplicateSignal)[keyof typeof EPartnerDuplicateSignal];

/** What the "Có phải là …?" table shows of a partner (QT-21 d). */
export interface IPartnerDuplicateCandidate extends ICodedRef {
  /** Masked to its last 4 digits for an individual (QT-34 a): shown as it comes. */
  taxCode: string | null;
  address: string | null;
  /** An inactive partner is shown with "(Ngừng dùng)" and has to be used again first (QT-22 g). */
  status: EPartnerStatus;
  /** One of our own companies: creating a partner beside it is asked again (QT-22 d). */
  isInternal: boolean;
}

/**
 * One row of the "Có phải là …?" table. Suggestions come strongest first (QT-21 e): by their
 * strongest signal, then by how many signals they match, then by code.
 */
export interface IPartnerDuplicateSuggestion {
  partner: IPartnerDuplicateCandidate;
  /** The signals matched, strongest first, for the "Khớp theo" column. Never empty. */
  signals: EPartnerDuplicateSignal[];
  /**
   * Set when the entry matched a merged partner: `partner` is then the one it was merged into,
   * shown with "khớp với DT00131 đã gộp vào đối tác này" (QT-21 f).
   */
  matchedMerged: ICodedRef | null;
}

/**
 * Body of `POST /partners/duplicate-suggestions`: what the "Thêm đối tác" form holds when "Lưu" is
 * pressed (QT-21 a). The numbers are compared in full (QT-34 c). An organization's ID number is
 * not compared: it is not kept.
 */
export interface IFindPartnerDuplicatesInput {
  name: string;
  kind?: EPartnerKind;
  taxCode?: string | null;
  identityNo?: string | null;
  phone?: string | null;
  email?: string | null;
}
