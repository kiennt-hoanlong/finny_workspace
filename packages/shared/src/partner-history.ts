import { TRecordHistoryValue } from './record-history';

/**
 * "Lịch sử thay đổi" of a partner (FIN-03 UC 4.3 step 3): one row per operation on the partner and
 * on what belongs to it, newest first. Asked for with `IRecordHistoryQuery`.
 */

/** What an operation was on: the partner, or a record shown on its page. */
export const EPartnerHistorySubject = {
  Partner: 'PARTNER',
  BankAccount: 'BANK_ACCOUNT',
  Alias: 'ALIAS',
  /** A row of "Thiết lập theo pháp nhân": `companyName` says whose. */
  CompanySetting: 'COMPANY_SETTING',
  /** A file of "Tệp đính kèm". */
  Attachment: 'ATTACHMENT',
} as const;

export type EPartnerHistorySubject =
  (typeof EPartnerHistorySubject)[keyof typeof EPartnerHistorySubject];

export const EPartnerHistoryAct = {
  Create: 'CREATE',
  Update: 'UPDATE',
  Delete: 'DELETE',
  /** A merge: another partner into this one (`MERGED_PARTNER`), or this one into the kept one. */
  Merge: 'MERGE',
  // A file, in the words of FIN-21 ("Nhật ký của việc trên tệp"): "Gắn tệp", "Sửa tệp", "Gỡ tệp".
  AttachFile: 'ATTACH_FILE',
  UpdateFile: 'UPDATE_FILE',
  DetachFile: 'DETACH_FILE',
} as const;

export type EPartnerHistoryAct = (typeof EPartnerHistoryAct)[keyof typeof EPartnerHistoryAct];

export const EPartnerHistoryField = {
  // The partner, in the order of its form (FIN-03 Bảng 4.2).
  Code: 'CODE',
  /** An old code taken off (UC 4.3 step 7): never one of a creation. */
  OldCode: 'OLD_CODE',
  Name: 'NAME',
  ShortName: 'SHORT_NAME',
  /** An `EPartnerKind`. */
  Kind: 'KIND',
  IsForeign: 'IS_FOREIGN',
  TaxCode: 'TAX_CODE',
  IdentityNo: 'IDENTITY_NO',
  OtherIdentityNos: 'OTHER_IDENTITY_NOS',
  IsCustomer: 'IS_CUSTOMER',
  IsSupplier: 'IS_SUPPLIER',
  /** The company of the group the partner stands for. */
  InternalCompany: 'INTERNAL_COMPANY',
  Address: 'ADDRESS',
  Email: 'EMAIL',
  Phone: 'PHONE',
  ContactName: 'CONTACT_NAME',
  DefaultReceivableCreditDays: 'DEFAULT_RECEIVABLE_CREDIT_DAYS',
  DefaultPayableCreditDays: 'DEFAULT_PAYABLE_CREDIT_DAYS',
  Groups: 'GROUPS',
  Note: 'NOTE',
  /** An `EPartnerSource`. */
  Source: 'SOURCE',
  /** An `EPartnerStatus`. */
  Status: 'STATUS',
  /** Of a merged partner: the one kept. */
  MergedInto: 'MERGED_INTO',
  // A merge, on the partner kept.
  MergedPartner: 'MERGED_PARTNER',
  VerificationNote: 'VERIFICATION_NOTE',
  // A bank account (Bảng 4.5).
  Bank: 'BANK',
  ForeignBankName: 'FOREIGN_BANK_NAME',
  SwiftCode: 'SWIFT_CODE',
  AccountNo: 'ACCOUNT_NO',
  AccountHolder: 'ACCOUNT_HOLDER',
  Branch: 'BRANCH',
  IsDefault: 'IS_DEFAULT',
  IsActive: 'IS_ACTIVE',
  // An alias.
  Alias: 'ALIAS',
  // What a company sets for the partner (Bảng 4.7).
  ReceivableAccount: 'RECEIVABLE_ACCOUNT',
  PayableAccount: 'PAYABLE_ACCOUNT',
  CreditLimit: 'CREDIT_LIMIT',
  ReceivableCreditDays: 'RECEIVABLE_CREDIT_DAYS',
  PayableCreditDays: 'PAYABLE_CREDIT_DAYS',
  // A file; its note is a `NOTE` as the partner's is.
  FileName: 'FILE_NAME',
  /** An `ERecordFileCategory`. */
  FileCategory: 'FILE_CATEGORY',
} as const;

export type EPartnerHistoryField = (typeof EPartnerHistoryField)[keyof typeof EPartnerHistoryField];

/**
 * A field that changed. A related record is written `code name`, a company and a bank by name, all
 * as they are now; a number of a person by its last 4 digits (QT-34 a); a kind, a source, a status
 * and the category of a file as their enum; a credit limit as a decimal in đồng. `null`: empty.
 */
export interface IPartnerHistoryChange {
  field: EPartnerHistoryField;
  before: TRecordHistoryValue;
  after: TRecordHistoryValue;
}

export interface IPartnerHistoryEntry {
  /** Unique in the answer, and what `IRecordHistoryQuery.upTo` takes. */
  id: string;
  occurredAt: string;
  /** Who ran the command for a change no user made; `null` when the system acted on its own. */
  actorName: string | null;
  act: EPartnerHistoryAct;
  subject: EPartnerHistorySubject;
  /**
   * The number of the bank account, the alias, or the name of the file. `null` for the partner and
   * for a setting.
   */
  subjectName: string | null;
  /** For a setting: the company, by its name as it is now. */
  companyName: string | null;
  /** For a partner an import added: the name of that import. */
  importName: string | null;
  /**
   * The fields that changed, in the order of their form: of a creation those with a value, of a
   * deletion those that had one. `null` when the caller may not see the values of the company the
   * setting belongs to (QT-19 b, FIN-21 UC-03 E3).
   */
  changes: IPartnerHistoryChange[] | null;
}
