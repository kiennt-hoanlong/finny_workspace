/**
 * FIN-03 partner directory: the values and shapes the backend and the frontend both use.
 *
 * Enums are const objects, not TS enums: their type is the union of the values, so it is checked
 * against the enums Prisma generates on the backend. A value added on one side only stops the build.
 */

import { EAccountDueDateSource } from './account';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';
import { maskPersonalNumber } from './employee';
import { EPermissionAction } from './permission';

import type { IApiErrorDetail } from './api-response';
import type { IBank } from './bank';

export const EPartnerKind = {
  Organization: 'ORGANIZATION',
  Individual: 'INDIVIDUAL',
} as const;

export type EPartnerKind = (typeof EPartnerKind)[keyof typeof EPartnerKind];

export const EPartnerStatus = {
  Active: 'ACTIVE',
  /** Kept for old vouchers, no longer offered when a new one is written. */
  Inactive: 'INACTIVE',
  /** A duplicate merged into another partner: read-only from then on. */
  Merged: 'MERGED',
} as const;

export type EPartnerStatus = (typeof EPartnerStatus)[keyof typeof EPartnerStatus];

/** The statuses a user sets by hand. `MERGED` is reached only through a merge. */
export const PARTNER_EDITABLE_STATUSES = [EPartnerStatus.Active, EPartnerStatus.Inactive] as const;

export type TPartnerEditableStatus = (typeof PARTNER_EDITABLE_STATUSES)[number];

export const EPartnerCodeChangeStatus = {
  Pending: 'PENDING',
  /** The steps needed are approved and the partner carries the new code. */
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
  Withdrawn: 'WITHDRAWN',
} as const;

export type EPartnerCodeChangeStatus =
  (typeof EPartnerCodeChangeStatus)[keyof typeof EPartnerCodeChangeStatus];

export const EPartnerCodeChangeDecision = {
  Approved: 'APPROVED',
  Rejected: 'REJECTED',
} as const;

export type EPartnerCodeChangeDecision =
  (typeof EPartnerCodeChangeDecision)[keyof typeof EPartnerCodeChangeDecision];

/** How a partner came into the directory. */
export const EPartnerSource = {
  /** Entered on the partner form. */
  Manual: 'MANUAL',
  /** Created by an Excel import. */
  Excel: 'EXCEL',
  /** "Tạo nhanh": created from the partner picker of a voucher (UC 4.4). */
  QuickCreate: 'QUICK_CREATE',
  /** "Nạp sẵn": it came with Finny. Only "Khách lẻ" did (QT-37): `isWalkInPartner`. */
  Seeded: 'SEEDED',
} as const;

export type EPartnerSource = (typeof EPartnerSource)[keyof typeof EPartnerSource];

// The columns are TEXT: these limits are the application's, the same in forms and in the API.
/** QT-02 a. */
export const PARTNER_CODE_MAX_LENGTH = 30;
export const PARTNER_NAME_MAX_LENGTH = 255;
export const PARTNER_SHORT_NAME_MAX_LENGTH = 100;
export const PARTNER_TAX_CODE_MAX_LENGTH = 20;
/** Số giấy tờ (table 4.2, field 16): a citizen ID card has 12 digits, a passport fewer. */
export const PARTNER_IDENTITY_NO_MAX_LENGTH = 20;
export const PARTNER_ADDRESS_MAX_LENGTH = 500;
/** Table 4.2, field 12. The address of an account takes one character less (`EMAIL_MAX_LENGTH`). */
export const PARTNER_EMAIL_MAX_LENGTH = 255;
export const PARTNER_PHONE_MAX_LENGTH = 30;
export const PARTNER_CONTACT_NAME_MAX_LENGTH = 200;
/** Longest default credit term, in days. Table 4.2 asks only for a whole number from 0: a guard of ours. */
export const PARTNER_CREDIT_DAYS_MAX = 999;
export const PARTNER_NOTE_MAX_LENGTH = 1000;
/** "Lý do" of an edit (table 4.2, field 17; QT-38). */
export const PARTNER_UPDATE_REASON_MAX_LENGTH = 1000;
/** Longest search text (`q`) the list endpoints accept. */
export const PARTNER_SEARCH_MAX_LENGTH = 100;
/** A day in Vietnam, as the "Ngày tạo" filter takes it. */
export const PARTNER_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** QT-36: the partners one export holds at most; past it, the filters are to be narrowed. */
export const PARTNER_EXPORT_MAX_ROWS = 20_000;

/** QT-10: the account of what a partner owes, where its company sets none. */
export const PARTNER_DEFAULT_RECEIVABLE_ACCOUNT = '131';
/** QT-10: the account of what is owed to a partner, where its company sets none. */
export const PARTNER_DEFAULT_PAYABLE_ACCOUNT = '331';
/** UC 4.7 3a: 131, or an account under it such as 1311. */
export const PARTNER_RECEIVABLE_ACCOUNT_PATTERN = /^131\d{0,7}$/;
/** UC 4.7 3b: 331, or an account under it such as 3311. */
export const PARTNER_PAYABLE_ACCOUNT_PATTERN = /^331\d{0,7}$/;
/** UC 4.7 3e, Bảng 4.7 field 4: whole đồng, 0 or more, at most 15 digits. */
export const PARTNER_CREDIT_LIMIT_PATTERN = /^\d{1,15}$/;

/**
 * QT-33 a: the roles a partner added on a journal line is given beforehand, by the "Nguồn ngày đến
 * hạn" of the account of the line: the accounts whose due date follows the receivable days of a
 * partner (131 and those under it, as seeded) are for customers, those of the payable days (331)
 * for suppliers. `null`: none, the user chooses. The user may change them (QT-33 c).
 */
export const partnerRolesForAccount = (
  dueDateSource: EAccountDueDateSource | null,
): { isCustomer: boolean; isSupplier: boolean } | null => {
  switch (dueDateSource) {
    case EAccountDueDateSource.PaymentTermReceivable:
      return { isCustomer: true, isSupplier: false };
    case EAccountDueDateSource.PaymentTermPayable:
      return { isCustomer: false, isSupplier: true };
    default:
      return null;
  }
};

export const EPartnerRole = {
  /** "Là khách hàng". */
  Customer: 'CUSTOMER',
  /** "Là nhà cung cấp". */
  Supplier: 'SUPPLIER',
} as const;

export type EPartnerRole = (typeof EPartnerRole)[keyof typeof EPartnerRole];

/** What keeps a partner in a role at a company (QT-26 e), as far as the user may know it. */
export const EPartnerRoleHold = {
  /** A balance on the side of the role: a customer owes, a supplier is owed. */
  Balance: 'BALANCE',
  /** Only a balance on the other side: money paid in advance. */
  Advance: 'ADVANCE',
  /** Drafts alone, or anything at a company where the user is no accountant: without figures. */
  Open: 'OPEN',
  /** Anything at the companies where the user holds no role: one entry for all, naming none. */
  Elsewhere: 'ELSEWHERE',
} as const;

export type EPartnerRoleHold = (typeof EPartnerRoleHold)[keyof typeof EPartnerRoleHold];

/** One of the `details` of `PARTNER_ROLE_IN_USE`: what is open at one company (UC 4.2 S3c). */
export interface IPartnerRoleHold extends IApiErrorDetail {
  code: EPartnerRoleHold;
  /** The role that cannot go. */
  role: EPartnerRole;
  /** `null` of `ELSEWHERE`. */
  companyName: string | null;
  /** In dong, above 0, of `BALANCE` and `ADVANCE`; `null` of the others. */
  amount: number | null;
}

/**
 * QT-37 a: the fixed code of "Khách lẻ", the partner shared by the sales to buyers nobody names.
 * Nobody is asked to give it another role (QT-37 e).
 */
export const WALK_IN_PARTNER_CODE = 'KHACH-LE';
export const WALK_IN_PARTNER_NAME = 'Khách lẻ';

/**
 * QT-37 b, e: "Khách lẻ" is neither merged nor deleted, and is no duplicate of anyone. Its tax code
 * is not checked (QT-04 d). Told by its source, which nothing changes.
 */
export const isWalkInPartner = ({ source }: { source: EPartnerSource }): boolean =>
  source === EPartnerSource.Seeded;

/** Groups one partner can be in. */
export const PARTNER_GROUPS_MAX = 20;
export const PARTNER_GROUP_CODE_MAX_LENGTH = 20;
export const PARTNER_GROUP_NAME_MAX_LENGTH = 255;
export const PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH = 255;
export const PARTNER_BANK_BRANCH_MAX_LENGTH = 255;

/**
 * A bank account number in its stored form, the same at every bank (QT-27.1 b, d): letters without
 * marks and digits, at most 34 of them, as 0011004567890, MINHAN6868 or an IBAN such as
 * DE89370400440532013000.
 */
export const PARTNER_BANK_ACCOUNT_NO_PATTERN = /^[A-Z0-9]{1,34}$/;

/**
 * The stored form of a bank account number: trimmed, its letters in upper case, so `minhan6868` and
 * `MINHAN6868` are one number. Apply it before checking the pattern. Nothing else is put right: a
 * number with a space, a dash or a marked letter inside is for whoever typed it to look at again,
 * as money sent to a number guessed here could reach somebody else.
 */
export const normalizeBankAccountNo = (value: string): string =>
  value.trim().replace(/[a-z]+/g, (letters) => letters.toUpperCase());

export const PARTNER_FOREIGN_BANK_NAME_MAX_LENGTH = 255;

/** A SWIFT code in its stored form: 8 or 11 letters and digits (table 4.5, field 1a). */
export const SWIFT_CODE_PATTERN = /^[A-Z0-9]{8}([A-Z0-9]{3})?$/;

/** The stored form of a SWIFT code: without spaces, in upper case. */
export const normalizeSwiftCode = (value: string): string => value.replace(/\s/g, '').toUpperCase();

/**
 * What a partner or group code may hold once normalised: letters, digits, dot, dash and
 * underscore, starting with a letter or a digit.
 */
export const PARTNER_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._-]*$/;

/** What the box of such a code takes as it is typed: the same characters, in either case. */
export const PARTNER_TYPED_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;

/**
 * The stored form of a partner or group code: trimmed and in upper case, so `ncc0001` and
 * `NCC0001` are one code (Q13 of the FIN-03 plan). Apply it before checking the pattern.
 */
export const normalizePartnerCode = (value: string): string => value.trim().toUpperCase();

/**
 * QT-02 b, g: a partner saved without a code is given `DT` and 5 digits, one more than the largest
 * such code any partner has carried (QT-02 c), and 6 digits once DT99999 was given. Customers and
 * suppliers share the one sequence.
 */
export const formatPartnerAutoCode = (sequence: number): string =>
  `DT${String(sequence).padStart(5, '0')}`;

/** A normalised tax code: digits, letters and dashes (`0101234567`, `0101234567-001`). */
export const PARTNER_TAX_CODE_PATTERN = /^[0-9A-Z-]+$/;

/** The stored form of a tax code, so one written in lower case still finds its duplicate. */
export const normalizeTaxCode = (value: string): string => value.trim().toUpperCase();

/** QT-04 c: a company in Vietnam has 10 digits; a branch adds a dash and 3 digits. */
export const PARTNER_ORGANIZATION_TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/;
/** QT-04 c: a person in Vietnam has 10 digits, or the 12 of their ID number since 01/07/2025. */
export const PARTNER_INDIVIDUAL_TAX_CODE_PATTERN = /^(\d{10}|\d{12})$/;

/** Whether a number is in the masked form of `maskPartnerNumber`: no number holds a `*`. */
export const isMaskedPartnerNumber = (value: string): boolean => value.includes('*');

/** What is wrong with the tax code of a partner (QT-04). */
export const EPartnerTaxCodeProblem = {
  /** An organization in Vietnam has none, and is not in a case that lets it (QT-04 a). */
  Required: 'REQUIRED',
  /** Not in the form QT-04 c sets for the kind. */
  Invalid: 'INVALID',
} as const;

export type EPartnerTaxCodeProblem =
  (typeof EPartnerTaxCodeProblem)[keyof typeof EPartnerTaxCodeProblem];

/**
 * QT-04 for a tax code in its stored form (`normalizeTaxCode`), `null` when it is fine. A foreign
 * partner's code is the one of its own country: any text up to `PARTNER_TAX_CODE_MAX_LENGTH`.
 * `mayBeMissing`: a row of an Excel file, or an edit of a partner that has none yet, where an
 * organization in Vietnam goes without one too; accounting adds it later (QT-04 a).
 */
export const partnerTaxCodeProblem = ({
  kind,
  isForeign,
  taxCode,
  mayBeMissing = false,
}: {
  kind: EPartnerKind;
  isForeign: boolean;
  taxCode: string | null;
  mayBeMissing?: boolean;
}): EPartnerTaxCodeProblem | null => {
  if (taxCode === null || taxCode === '') {
    const isRequired = kind === EPartnerKind.Organization && !isForeign && !mayBeMissing;
    return isRequired ? EPartnerTaxCodeProblem.Required : null;
  }
  // The masked form the API shows an individual's number in (QT-34 a) is not a tax code.
  if (isMaskedPartnerNumber(taxCode)) {
    return EPartnerTaxCodeProblem.Invalid;
  }
  if (isForeign) {
    return null;
  }
  const pattern =
    kind === EPartnerKind.Organization
      ? PARTNER_ORGANIZATION_TAX_CODE_PATTERN
      : PARTNER_INDIVIDUAL_TAX_CODE_PATTERN;
  return pattern.test(taxCode) ? null : EPartnerTaxCodeProblem.Invalid;
};

/** What the books know a partner by besides its code (QT-26 a, b). */
type TPartnerIdentity = Pick<IPartner, 'name' | 'kind' | 'isForeign' | 'taxCode'>;

/**
 * QT-26 a, b: whether an edit changes the name, the kind, "Nước ngoài" or the tax code of a partner.
 * One in the books needs a reason for it. Adding a tax code still missing changes nothing the books
 * hold.
 */
export const changesPartnerIdentity = (saved: TPartnerIdentity, next: TPartnerIdentity): boolean =>
  next.name !== saved.name ||
  next.kind !== saved.kind ||
  next.isForeign !== saved.isForeign ||
  (saved.taxCode !== null && next.taxCode !== saved.taxCode);

/** Số giấy tờ in its stored form: letters and digits, spaces left out, upper case. */
export const PARTNER_IDENTITY_NO_PATTERN = /^[0-9A-Z]+$/;

export const normalizeIdentityNo = (value: string): string =>
  value.replace(/\s/g, '').toUpperCase();

/**
 * QT-34 a: an individual's numbers (tax code, ID number, bank account) are masked as FIN-01 masks a
 * person's: only the last 4 characters show, and none of a number of 4 characters or fewer.
 */
export const maskPartnerNumber = (value: string): string => maskPersonalNumber(value);

/**
 * The form in which two names of a partner are compared: Unicode NFC, trimmed, inner spaces
 * collapsed, lower case. "Cty  Minh An" and "cty minh an" are the same name.
 */
export const normalizePartnerNameKey = (value: string): string =>
  value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

/** What a list or a link needs of a related record. */
export interface ICodedRef {
  id: string;
  code: string;
  name: string;
}

/** A partner as the API returns it. JSON has no date type: dates are ISO 8601 strings. */
export interface IPartner {
  id: string;
  code: string;
  name: string;
  /** A short name to find the partner by. */
  shortName: string | null;
  /** Other names the partner is known by, in alphabetical order. A search finds it by each one. */
  aliases: string[];
  kind: EPartnerKind;
  isCustomer: boolean;
  isSupplier: boolean;
  /** Đối tác nước ngoài: the tax code is optional and of any form (QT-04). */
  isForeign: boolean;
  taxCode: string | null;
  /** Số giấy tờ: an individual's ID card or passport number; always `null` for an organization. */
  identityNo: string | null;
  /**
   * Số giấy tờ khác (QT-13.3 f): the ID numbers of partners merged into this one that differ from
   * its own. Compared like its own for duplicates; a person's are masked like it (QT-34).
   */
  otherIdentityNos: string[];
  address: string | null;
  phone: string | null;
  email: string | null;
  /** The person to talk to at the partner. */
  contactName: string | null;
  /**
   * Default credit terms in days, used where a company sets none of its own (QT-09): how long the
   * partner may owe us (receivable, account 131) and how long we may owe the partner (payable,
   * account 331). `null` is no term.
   */
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
  note: string | null;
  status: EPartnerStatus;
  source: EPartnerSource;
  /** Set when the partner is one of our own companies: transactions with it are internal. */
  internalCompany: ICodedRef | null;
  /** Set exactly when `status` is `MERGED`: the partner that replaced this one. */
  mergedInto: ICodedRef | null;
  /** In the order of their codes. */
  groups: ICodedRef[];
  createdAt: string;
  updatedAt: string;
}

/** A merge suggestion, waiting for an accountant, that saving a partner made. */
export interface IPartnerSaveMergeSuggestion {
  id: string;
  /** The other partner of the pair. */
  other: ICodedRef;
}

/**
 * What `POST /partners` and `PATCH /partners/:id` answer: the partner saved, and the merge
 * suggestions its save made, for the message after it. A create makes them when someone not an
 * accountant answers "Không phải, thêm đối tác mới" (QT-22 f, UC 4.2 bước 6); an edit, when the scan
 * that follows it finds a pair (QT-23 b, UC 4.2 luồng sửa bước 4). Empty otherwise.
 */
export interface ISavedPartner extends IPartner {
  createdMergeSuggestions: IPartnerSaveMergeSuggestion[];
}

/**
 * What `GET /partners/code-check?code=` answers. The "Thêm đối tác" form asks it first, so that a
 * taken code is told before what is checked after it (FIN-03 UC 4.2 5c). Nothing is kept for
 * whoever asks: the save checks again.
 */
export interface IPartnerCodeCheck {
  /** The code asked about, in its stored form. */
  code: string;
  /**
   * QT-01: a partner carries the code, a merged or a deleted one included, or has it as an old
   * code: from before a code change, or of an Excel row it was chosen for.
   */
  isTaken: boolean;
}

/**
 * Why a partner is in the result of a search although none of the fields the list shows holds the
 * words (FIN-03 UC 4.1 bước 3, 3b, 3c). The list writes one line per match under the partner.
 */
export const EPartnerSearchMatchField = {
  /** 3b: the code of a partner merged into this one (QT-14 b). */
  MergedCode: 'MERGED_CODE',
  /**
   * 3c: an old code of this partner, from before a code change (QT-25 b) or of an Excel row it was
   * chosen for (QT-22 b).
   */
  OldCode: 'OLD_CODE',
  /** Bước 3, for whoever may edit partners: its ID number, or another one (QT-13.3 f). */
  IdentityNo: 'IDENTITY_NO',
  /** Bước 3, for whoever may edit partners: an account number, of an account in use or not. */
  BankAccount: 'BANK_ACCOUNT',
  /** Bước 3, for whoever may edit partners. */
  Phone: 'PHONE',
  /** Bước 3, for whoever may edit partners. */
  Email: 'EMAIL',
} as const;

export type EPartnerSearchMatchField =
  (typeof EPartnerSearchMatchField)[keyof typeof EPartnerSearchMatchField];

export interface IPartnerSearchMatch {
  field: EPartnerSearchMatchField;
  /**
   * What matched, as stored: a code, a phone, an email, an ID or account number. A person's ID
   * and account numbers come masked to their last 4 characters (QT-34 a).
   */
  value: string;
  /** The bank of a matched account, by the name the list uses ("Vietcombank"); `null` otherwise. */
  bankName: string | null;
}

/** A row of the partner list. */
export interface IPartnerListItem extends IPartner {
  /**
   * Empty without a search, or when the words are in the code, name, short name, an alias or the
   * tax code. Otherwise the matches that brought the partner in, in the order of `field`.
   */
  searchMatches: IPartnerSearchMatch[];
}

/** Where `POST /partners` is sent from: the partner form, or the picker of a voucher. */
export type TPartnerFormSource = typeof EPartnerSource.Manual | typeof EPartnerSource.QuickCreate;

/**
 * Body of `POST /partners`. A text field left out, empty or `null` is stored as "none".
 * `kind` defaults to `ORGANIZATION`, `isCustomer`, `isSupplier` and `isForeign` to `false`; at
 * least one of `isCustomer` and `isSupplier` must be `true`.
 */
export interface ICreatePartnerInput {
  /** Left out, empty or `null`: the partner is given the next `DT` code when it is saved (QT-02). */
  code?: string | null;
  name: string;
  shortName?: string | null;
  kind?: EPartnerKind;
  isCustomer?: boolean;
  isSupplier?: boolean;
  isForeign?: boolean;
  /** Checked against `kind` and `isForeign` by `partnerTaxCodeProblem` (QT-04). */
  taxCode?: string | null;
  /** Individuals only: an organization's is not kept. */
  identityNo?: string | null;
  /** "Tạo nhanh" on a voucher (UC 4.4), else the partner form. Left out: the form. */
  source?: TPartnerFormSource;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  contactName?: string | null;
  /** Whole numbers from 0 to `PARTNER_CREDIT_DAYS_MAX`; `null` is no term. */
  receivableCreditDays?: number | null;
  payableCreditDays?: number | null;
  note?: string | null;
  /** Active groups only. */
  groupIds?: string[];
  /** One of our companies, an active one; several partners may stand for one (QT-06 b). */
  internalCompanyId?: string | null;
  /**
   * "Không phải, thêm đối tác mới" (QT-22 e, f): the partners
   * `POST /partners/duplicate-suggestions` offered that the user said this one is not. Each pair is
   * remembered when an accountant of the working company creates the partner; otherwise each is left
   * as a merge suggestion waiting.
   */
  notDuplicateOfIds?: string[];
}

/**
 * Body of `PATCH /partners/:id`. A field left out keeps its value, `null` clears a text field, and
 * `groupIds` replaces the groups. The code is not here: it changes only through an approved code
 * change. A merged partner cannot be edited.
 */
export interface IUpdatePartnerInput extends Partial<
  Omit<ICreatePartnerInput, 'code' | 'notDuplicateOfIds' | 'source'>
> {
  status?: TPartnerEditableStatus;
  /**
   * "Lý do" (QT-26 a, b): required when an entry in the books names the partner
   * (`IPartnerUsage.hasPostedEntry`) and the edit `changesPartnerIdentity`; read for nothing else.
   * Missing, blank or over `PARTNER_UPDATE_REASON_MAX_LENGTH`: `FIELDS_REJECTED`. The name such a
   * partner had stays one of its aliases (`EPartnerAliasSource.Renamed`).
   */
  reason?: string;
  /**
   * The `updatedAt` of the partner the page read. Saved since, nothing is saved ("Hai người sửa
   * cùng lúc"): `409 RECORD_CHANGED`, or `RECORD_CHANGED_BY_YOU` when the caller did it; the
   * caller's own save sent again is answered as saved. A `status` alone, moved already by someone
   * else: `409 DONE_BY_SOMEONE_ELSE`. Left out, nothing is checked.
   */
  expectedUpdatedAt?: string;
}

/** A column the partner list is sorted by (UC 4.1 step 1). */
export const EPartnerSort = {
  Code: 'code',
  Name: 'name',
} as const;

export type EPartnerSort = (typeof EPartnerSort)[keyof typeof EPartnerSort];

/** Which way a list is sorted: up, from A to Z, or down. */
export const ESortDirection = {
  Asc: 'asc',
  Desc: 'desc',
} as const;

export type ESortDirection = (typeof ESortDirection)[keyof typeof ESortDirection];

/** Query of `GET /partners`. */
export interface IPartnerListQuery {
  page?: number;
  limit?: number;
  /** By code when left out. */
  sort?: EPartnerSort;
  /** Up when left out. */
  direction?: ESortDirection;
  /** Part of the code, the name, the short name, an alias or the tax code, case ignored. */
  q?: string;
  /** A whole tax code, normalised: how a form finds partners that already carry it. */
  taxCode?: string;
  kind?: EPartnerKind;
  /** Left out: every status, merged partners included. */
  status?: EPartnerStatus;
  isCustomer?: boolean;
  isSupplier?: boolean;
  groupId?: string;
  /** `true`: only partners that are one of our own companies. `false`: only the others. */
  isInternal?: boolean;
  /** `false`: leaves out merged partners, as a picker does (UC 4.9 1b). `true`: only those. */
  isMerged?: boolean;
  source?: EPartnerSource;
  /** "Ngày tạo": a day in Vietnam, yyyy-mm-dd. Partners created on that day or later. */
  createdFrom?: string;
  /** "Ngày tạo": a day in Vietnam, yyyy-mm-dd. Partners created on that day or earlier. */
  createdTo?: string;
}

/** QT-36: `POST /partners/export` takes the filters of the list, without its pages and its order. */
export type TPartnerExportQuery = Omit<IPartnerListQuery, 'page' | 'limit' | 'sort' | 'direction'>;

/**
 * QT-36 b: a partner as the MISA template of customers and suppliers takes it, in the order of
 * the codes. Neither account numbers nor ID numbers. A person's tax code is in full, as MISA needs
 * it, except to an administrator (QT-34 b).
 */
export interface IPartnerExportRow {
  code: string;
  name: string;
  kind: EPartnerKind;
  taxCode: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  isCustomer: boolean;
  isSupplier: boolean;
  groups: ICodedRef[];
}

/**
 * Body of `POST /partners/:id/aliases`: one more name the partner is known by, such as the name a
 * user typed before choosing this partner with "Dùng đối tác này". A name the partner already
 * carries, as its name or as an alias ("tên chuẩn hóa"), changes nothing and is no error. Answers
 * with `IPartnerWithSavedAlias`. Refused with `PARTNER_MERGED` when the partner is merged.
 */
export interface IAddPartnerAliasInput {
  name: string;
}

/**
 * What `POST /partners/:id/aliases` answers: the partner, and what "Dùng đối tác này" kept of the
 * name typed, for the message after it (QT-22 b).
 */
export interface IPartnerWithSavedAlias extends IPartner {
  /**
   * The name added as an alias. `null` when none was: the partner carries it already, or it is
   * only a word such as "Công ty TNHH".
   */
  savedAlias: string | null;
}

/**
 * QT-34 b: "Hiện" on the partner page, the numbers a person's partner shows masked, in full. Each
 * reveal is logged; an administrator never gets them.
 */
export interface IPartnerRevealedNumbers {
  identityNo: string | null;
  otherIdentityNos: string[];
  taxCode: string | null;
  bankAccounts: { id: string; accountNo: string }[];
}

/**
 * Body of `POST /partners/:id/aliases/remove` (QT-18): the alias to remove, as listed (case and
 * spaces ignored). Answers with the partner; `404` when the partner carries no such alias.
 */
export interface IRemovePartnerAliasInput {
  name: string;
}

/**
 * Body of `POST /partners/:id/old-codes/remove` (UC 4.3 step 7): the code of an Excel row, kept
 * when "Dùng đối tác này" was chosen for it, to take off. A new partner may have it from then on.
 * Answers with the partner; `PARTNER_OLD_CODE_KEPT` for any other old code of it, `404` when it has
 * no such code.
 */
export interface IRemovePartnerOldCodeInput {
  code: string;
}

/** The bank of an account at "Ngân hàng nước ngoài", typed in (QT-27.1 d). */
export interface IPartnerForeignBank {
  /** Such as "Deutsche Bank". */
  name: string;
  /** Such as `DEUTDEFF`. */
  swiftCode: string;
}

/**
 * A bank account of a partner. `GET /partners/:id/bank-accounts` lists the default one first and
 * those no longer in use last.
 */
export interface IPartnerBankAccount {
  id: string;
  bank: IBank;
  /** The bank itself when `bank` is "Ngân hàng nước ngoài" (`isForeignBank`), else `null`. */
  foreignBank: IPartnerForeignBank | null;
  accountNo: string;
  /** Empty only on an account written before the holder was asked for. */
  accountHolder: string | null;
  branch: string | null;
  /** At most one account of a partner is the default, and only an active one. */
  isDefault: boolean;
  /** An inactive account is kept, but no longer offered for a payment. */
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Body of `POST /partners/:id/bank-accounts`. The account number is stored as
 * `normalizeBankAccountNo` leaves it. The same bank and number twice on one partner is refused with
 * `PARTNER_BANK_ACCOUNT_TAKEN`.
 * `isDefault` (default `false`) takes the default from the account that had it. On a partner without
 * a default, the account added is the one whatever it says (QT-07 b, e). Refused with
 * `PARTNER_MERGED` when the partner is merged, as are a change and a removal.
 *
 * At "Ngân hàng nước ngoài" (QT-27.1 d): `foreignBank` is required, and a partner not marked
 * foreign is refused with `PARTNER_BANK_FOREIGN_ONLY`. At any other bank, `foreignBank` is left out.
 */
export interface ICreatePartnerBankAccountInput {
  bankId: string;
  foreignBank?: IPartnerForeignBank | null;
  accountNo: string;
  accountHolder: string;
  branch?: string | null;
  isDefault?: boolean;
}

/**
 * Body of `PATCH /partners/:id/bank-accounts/:accountId`. The bank and the number do not change:
 * another account is a new one. An account made inactive stops being the default. One made active
 * again becomes it on a partner without a default (QT-07 e). Making an inactive account the default
 * is refused with `PARTNER_BANK_ACCOUNT_INACTIVE`, unless the same body makes it active again.
 */
export interface IUpdatePartnerBankAccountInput {
  accountHolder?: string;
  branch?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
  /** The `updatedAt` of the account the page read: as `IUpdatePartnerInput.expectedUpdatedAt`. */
  expectedUpdatedAt?: string;
}

export interface IPartnerGroup {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  /**
   * Partners in the group, active or not. The merged ones are left out: the partner kept took their
   * groups over (QT-13.3 e), and nobody can take them out of one.
   */
  partnerCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Body of `POST /partner-groups`. */
export interface ICreatePartnerGroupInput {
  code: string;
  name: string;
}

/**
 * Body of `PATCH /partner-groups/:id`. The code of a group never changes (QT-35 b). An inactive
 * group keeps its partners but takes no new one.
 */
export interface IUpdatePartnerGroupInput {
  name?: string;
  isActive?: boolean;
  /** The `updatedAt` of the group as it was read: a newer one is refused. */
  expectedUpdatedAt: string;
}

/** Query of `GET /partner-groups`. Results are in the order of their codes. */
export interface IPartnerGroupListQuery {
  page?: number;
  limit?: number;
  /** Part of the code or the name, case ignored. */
  q?: string;
  isActive?: boolean;
}

/** The values a company sets for a partner (UC 4.7, Bảng 4.7). `null`: the default applies. */
export interface IPartnerCompanySettingValues {
  /** `PARTNER_RECEIVABLE_ACCOUNT_PATTERN`. */
  receivableAccountCode: string | null;
  /** `PARTNER_PAYABLE_ACCOUNT_PATTERN`. */
  payableAccountCode: string | null;
  /** Đồng: `PARTNER_CREDIT_LIMIT_PATTERN`. A limit saved before v0.4.0 may have decimals: "1234.5". */
  creditLimit: string | null;
  /** Whole numbers from 0 to `PARTNER_CREDIT_DAYS_MAX`. */
  receivableCreditDays: number | null;
  payableCreditDays: number | null;
}

/**
 * What applies to a partner at a company (QT-09, QT-10): each saved value, else 131 or 331, the
 * partner's default credit days, and no limit.
 */
export interface IPartnerAppliedSetting extends IPartnerCompanySettingValues {
  receivableAccountCode: string;
  payableAccountCode: string;
}

/**
 * One of the `details` of `PARTNER_OLD_BALANCE_LEFT`: an account the company stops using for the
 * partner while there is a balance on it (UC 4.7 3d).
 */
export interface IPartnerOldBalance extends IApiErrorDetail {
  /** `CUSTOMER`: the receivable account. `SUPPLIER`: the payable one. */
  code: EPartnerRole;
  /** The account left, such as `131`, and the one used from now on, such as `1311`. */
  from: string;
  to: string;
}

/** Body of `PUT /partners/:id/company-settings/:companyId`: a field left out is `null`. */
export type TUpdatePartnerCompanySettingInput = Partial<IPartnerCompanySettingValues> & {
  /**
   * The `updatedAt` of the row the page read, `null` when the company had saved nothing: as
   * `IUpdatePartnerInput.expectedUpdatedAt`. Left out, nothing is checked.
   */
  expectedUpdatedAt?: string | null;
  /** "Vẫn lưu" of 3d: sent again after `PARTNER_OLD_BALANCE_LEFT`. */
  acknowledgeOldBalances?: boolean;
};

/**
 * A row of "Thiết lập theo pháp nhân" on the partner page (UC 4.3 step 2, UC 4.7): one per
 * company where the caller may see the directory, in the order of the codes.
 */
export interface IPartnerCompanySetting {
  company: ICodedRef;
  /** `false` keeps the row, marked "(ngừng hoạt động)", with nothing to edit (UC 4.7 step 1). */
  isCompanyActive: boolean;
  /** What the company saved; `null` when it saved nothing, shown "mặc định". */
  saved: IPartnerCompanySettingValues | null;
  /** When the company last saved it; `null` with `saved`. A save sends it back to be checked. */
  updatedAt: string | null;
  applied: IPartnerAppliedSetting;
  /** "Sửa": the Update cell at that company (QT-19 b), an active company, a partner not merged. */
  canUpdate: boolean;
}

/** The cells of FIN-03 that change the directory. */
export const PARTNER_WRITE_ACTIONS: readonly EPermissionAction[] = [
  EPermissionAction.Create,
  EPermissionAction.Update,
  EPermissionAction.Delete,
];
