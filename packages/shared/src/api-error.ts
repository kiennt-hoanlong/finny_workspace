/**
 * Machine-readable reason of a failed response. Clients branch on this, never on `message`
 * (English text meant for logs and developers).
 *
 * The first group is what the HTTP status alone says. The rest name one business rule each.
 */
export const EApiErrorCode = {
  BadRequest: 'BAD_REQUEST',
  ValidationFailed: 'VALIDATION_FAILED',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  RateLimited: 'RATE_LIMITED',
  UpstreamUnavailable: 'UPSTREAM_UNAVAILABLE',
  Internal: 'INTERNAL_ERROR',

  InvalidCredentials: 'INVALID_CREDENTIALS',
  LoginLocked: 'LOGIN_LOCKED',
  /** The wrong password that started the lock; later tries get `LoginLocked`. */
  LoginLockStarted: 'LOGIN_LOCK_STARTED',
  // The four below are only answered when the password was right, so they reveal nothing.
  AccountLocked: 'ACCOUNT_LOCKED',
  AccountLockedAdministrator: 'ACCOUNT_LOCKED_ADMINISTRATOR',
  TemporaryPasswordExpired: 'TEMPORARY_PASSWORD_EXPIRED',
  TemporaryPasswordExpiredAdministrator: 'TEMPORARY_PASSWORD_EXPIRED_ADMINISTRATOR',
  PasswordChangeRequired: 'PASSWORD_CHANGE_REQUIRED',
  PermissionDenied: 'PERMISSION_DENIED',
  NoRoleAtCompany: 'NO_ROLE_AT_COMPANY',
  WorkingCompanyChanged: 'WORKING_COMPANY_CHANGED',
  CompanyInactive: 'COMPANY_INACTIVE',
  PasswordConfirmationRequired: 'PASSWORD_CONFIRMATION_REQUIRED',
  PasswordConfirmationWrong: 'PASSWORD_CONFIRMATION_WRONG',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  EmailTaken: 'EMAIL_TAKEN',
  LastAdmin: 'LAST_ADMIN',

  /**
   * Someone saved the record after the page read it ("Hai người sửa cùng lúc", FIN-03 mục 6):
   * the request named the `updatedAt` it read in `expectedUpdatedAt`, and nothing was saved.
   */
  ChangedSinceRead: 'CHANGED_SINCE_READ',

  // FIN-03 partner directory.
  /** Another partner already has this code. */
  PartnerCodeTaken: 'PARTNER_CODE_TAKEN',
  /** `internalCompanyId` names a company that does not exist or is inactive (QT-06). */
  PartnerCompanyUnavailable: 'PARTNER_COMPANY_UNAVAILABLE',
  /** An organization in Vietnam needs a tax code (QT-04 a). */
  PartnerTaxCodeRequired: 'PARTNER_TAX_CODE_REQUIRED',
  /** The tax code is not in the form QT-04 c sets for the partner's kind. */
  PartnerTaxCodeInvalid: 'PARTNER_TAX_CODE_INVALID',
  /** A partner is a customer, a supplier, or both (UC 4.2 step 3). */
  PartnerRoleRequired: 'PARTNER_ROLE_REQUIRED',
  /** Another group already has this code. */
  PartnerGroupCodeTaken: 'PARTNER_GROUP_CODE_TAKEN',
  /** A group sent in `groupIds` does not exist or is inactive. */
  PartnerGroupUnavailable: 'PARTNER_GROUP_UNAVAILABLE',
  /** The partner was merged into another one: it can no longer change, nor take part in a merge. */
  PartnerMerged: 'PARTNER_MERGED',
  /**
   * The partner took part in a confirmed merge, kept or merged: it is not deleted, only stopped
   * (UC 4.8 3b, QT-12 a).
   */
  PartnerInConfirmedMerge: 'PARTNER_IN_CONFIRMED_MERGE',
  /** A merge suggestion pairs a partner with itself (UC 4.9 1a). */
  PartnerMergeSamePartner: 'PARTNER_MERGE_SAME_PARTNER',
  /** The two partners differ in "Công ty trong nhóm": they cannot be merged (QT-13.1 b). */
  PartnerMergeBlocked: 'PARTNER_MERGE_BLOCKED',
  /** The two partners' tax codes or identity numbers differ: a verification note is needed (QT-13.2). */
  PartnerMergeVerificationRequired: 'PARTNER_MERGE_VERIFICATION_REQUIRED',
  /** The code typed to confirm is not the code of the partner merged (UC 4.9 3c). */
  PartnerMergeCodeMismatch: 'PARTNER_MERGE_CODE_MISMATCH',
  /** The merge suggestion no longer waits: someone decided on it first. */
  PartnerMergeSuggestionDecided: 'PARTNER_MERGE_SUGGESTION_DECIDED',
  /**
   * The body of an import is larger than `PARTNER_IMPORT_MAX_BODY_BYTES` (UC 4.6 2b): no import
   * was made. More rows than `PARTNER_IMPORT_MAX_ROWS` is `VALIDATION_FAILED`.
   */
  PartnerImportTooLarge: 'PARTNER_IMPORT_TOO_LARGE',
  /** The import row no longer waits for a choice: someone decided on it first. */
  PartnerImportRowDecided: 'PARTNER_IMPORT_ROW_DECIDED',
  /** The partner is inactive: it has to be used again before it is chosen (QT-22 g). */
  PartnerInactive: 'PARTNER_INACTIVE',
  /**
   * The partner has a code change waiting for approval: no second one until then. A merge does not
   * wait for it: the request of the partner merged is rejected (QT-13.6 a).
   */
  PartnerCodeChangePending: 'PARTNER_CODE_CHANGE_PENDING',
  /** The code change request is closed, or the step the caller named no longer waits. */
  PartnerCodeChangeDecided: 'PARTNER_CODE_CHANGE_DECIDED',
  /** The partner already has this account at this bank. */
  PartnerBankAccountTaken: 'PARTNER_BANK_ACCOUNT_TAKEN',
  /** An inactive bank account cannot be the partner's default one. */
  PartnerBankAccountInactive: 'PARTNER_BANK_ACCOUNT_INACTIVE',
  /** "Ngân hàng nước ngoài" is for a partner marked foreign only (QT-27.1 d). */
  PartnerBankForeignOnly: 'PARTNER_BANK_FOREIGN_ONLY',
  /** More partners match the filters than one export holds: narrow them, by "Ngày tạo" say. */
  PartnerExportTooLarge: 'PARTNER_EXPORT_TOO_LARGE',
} as const;

export type EApiErrorCode = (typeof EApiErrorCode)[keyof typeof EApiErrorCode];

const API_ERROR_CODES: ReadonlySet<string> = new Set(Object.values(EApiErrorCode));

export const isApiErrorCode = (value: unknown): value is EApiErrorCode =>
  typeof value === 'string' && API_ERROR_CODES.has(value);

const STATUS_CODES: Readonly<Record<number, EApiErrorCode>> = {
  400: EApiErrorCode.BadRequest,
  401: EApiErrorCode.Unauthenticated,
  403: EApiErrorCode.Forbidden,
  404: EApiErrorCode.NotFound,
  409: EApiErrorCode.Conflict,
  429: EApiErrorCode.RateLimited,
  502: EApiErrorCode.UpstreamUnavailable,
  503: EApiErrorCode.UpstreamUnavailable,
  504: EApiErrorCode.UpstreamUnavailable,
};

/** The code of an error that names no business rule: what its HTTP status says. */
export const apiErrorCodeForStatus = (statusCode: number): EApiErrorCode =>
  STATUS_CODES[statusCode] ??
  (statusCode >= 500 ? EApiErrorCode.Internal : EApiErrorCode.BadRequest);
