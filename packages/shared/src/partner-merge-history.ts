/**
 * "Lịch sử gộp" of a partner (FIN-03 UC 4.3 step 6): the merges it took part in, kept or merged, and
 * what each one did. A merge is never undone, so this is where one done by mistake is looked up
 * (QT-14 e, f). For whoever views the partner.
 */
import type { ICodedRef, IPartner, IPartnerBankAccount } from './partner';
import type { EPartnerDuplicateSignal } from './partner-duplicate';
import type { EPartnerMergeSuggestionOrigin } from './partner-merge-suggestion';
import type { IUserRef } from './user';

/** A row of "Lịch sử gộp", newest first. */
export interface IPartnerMerge {
  /** The suggestion that was confirmed. */
  id: string;
  mergedAt: string;
  /** Both by their code and name as they are now. */
  merged: ICodedRef;
  kept: ICodedRef;
  /** "Căn cứ", as in the list of suggestions: empty for a pair that shared none. */
  signals: EPartnerDuplicateSignal[];
  sharesInternalCompany: boolean;
  origin: EPartnerMergeSuggestionOrigin;
  confirmedBy: IUserRef | null;
  /** Asked for when the identities of the two differed (QT-13.2 d). */
  verificationNote: string | null;
  /** The vouchers not posted yet that moved to the partner kept (QT-13.3 a). */
  movedVoucherCount: number;
}

/** A voucher a merge moved, as it stands now. */
export interface IPartnerMovedVoucher {
  id: string;
  /** The name of its type; `null`: none chosen yet. */
  voucherType: string | null;
  /** The number of the entry once posted, else the one of the voucher; `null` without either. */
  number: string | null;
  /** `YYYY-MM-DD`. */
  postingDate: string;
  /** VND. */
  amount: number;
  companyName: string;
}

/** "Xem bản chụp": the partner merged as it was just before, and what moved. Only read. */
export interface IPartnerMergeSnapshot {
  /** The numbers of a person are masked, as on its page (QT-34 a). */
  partner: IPartner;
  bankAccounts: IPartnerBankAccount[];
  /** Those at the companies where the caller views the directory (QT-19 b), by posting date. */
  vouchers: IPartnerMovedVoucher[];
  /** The others moved: at a company the caller does not view, or deleted since. */
  unlistedVoucherCount: number;
}
