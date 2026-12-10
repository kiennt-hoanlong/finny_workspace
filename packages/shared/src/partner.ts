/**
 * FIN-03 partner directory: the values and shapes the backend and the frontend both use.
 *
 * Enums are const objects, not TS enums: their type is the union of the values, so it is checked
 * against the enums Prisma generates on the backend. A value added on one side only stops the build.
 */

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
  /** Both approvals are in and the partner carries the new code. */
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
} as const;

export type EPartnerSource = (typeof EPartnerSource)[keyof typeof EPartnerSource];

// The columns are TEXT: these limits are the application's, the same in forms and in the API.
export const PARTNER_CODE_MAX_LENGTH = 20;
export const PARTNER_NAME_MAX_LENGTH = 255;
export const PARTNER_SHORT_NAME_MAX_LENGTH = 100;
export const PARTNER_TAX_CODE_MAX_LENGTH = 20;
export const PARTNER_ADDRESS_MAX_LENGTH = 500;
export const PARTNER_PHONE_MAX_LENGTH = 30;
export const PARTNER_CONTACT_NAME_MAX_LENGTH = 200;
/** Longest default credit term, in days. Table 4.2 asks only for a whole number from 0: a guard of ours. */
export const PARTNER_CREDIT_DAYS_MAX = 999;
export const PARTNER_NOTE_MAX_LENGTH = 1000;
/** Longest search text (`q`) the list endpoints accept. */
export const PARTNER_SEARCH_MAX_LENGTH = 100;
/** Groups one partner can be in. */
export const PARTNER_GROUPS_MAX = 20;
/** Partners one merge folds into the partner kept. */
export const PARTNER_MERGE_SOURCES_MAX = 20;
export const PARTNER_GROUP_CODE_MAX_LENGTH = 20;
export const PARTNER_GROUP_NAME_MAX_LENGTH = 100;
export const PARTNER_BANK_ACCOUNT_HOLDER_MAX_LENGTH = 255;
export const PARTNER_BANK_BRANCH_MAX_LENGTH = 255;

/** A bank account number in its stored form: digits only, 6 to 20 of them. */
export const PARTNER_BANK_ACCOUNT_NO_PATTERN = /^\d{6,20}$/;

/**
 * The stored form of a bank account number: without spaces, so `0011 0045 67890` and
 * `0011004567890` are one number. Apply it before checking the pattern.
 */
export const normalizeBankAccountNo = (value: string): string => value.replace(/\s/g, '');

/**
 * What a partner or group code may hold once normalised: letters, digits, dot, dash and
 * underscore, starting with a letter or a digit.
 */
export const PARTNER_CODE_PATTERN = /^[A-Z0-9][A-Z0-9._-]*$/;

/**
 * The stored form of a partner or group code: trimmed and in upper case, so `ncc0001` and
 * `NCC0001` are one code (Q13 of the FIN-03 plan). Apply it before checking the pattern.
 */
export const normalizePartnerCode = (value: string): string => value.trim().toUpperCase();

/** A normalised tax code: digits, letters and dashes (`0101234567`, `0101234567-001`). */
export const PARTNER_TAX_CODE_PATTERN = /^[0-9A-Z-]+$/;

/** The stored form of a tax code, so one written in lower case still finds its duplicate. */
export const normalizeTaxCode = (value: string): string => value.trim().toUpperCase();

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
  taxCode: string | null;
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

/**
 * Body of `POST /partners`. A text field left out, empty or `null` is stored as "none".
 * `kind` defaults to `ORGANIZATION`, `isCustomer` and `isSupplier` to `false`.
 */
export interface ICreatePartnerInput {
  code: string;
  name: string;
  shortName?: string | null;
  kind?: EPartnerKind;
  isCustomer?: boolean;
  isSupplier?: boolean;
  taxCode?: string | null;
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
  /** At most one partner per company. */
  internalCompanyId?: string | null;
}

/**
 * Body of `PATCH /partners/:id`. A field left out keeps its value, `null` clears a text field, and
 * `groupIds` replaces the groups. The code is not here: it changes only through an approved code
 * change. A merged partner cannot be edited.
 */
export interface IUpdatePartnerInput extends Partial<Omit<ICreatePartnerInput, 'code'>> {
  status?: TPartnerEditableStatus;
}

/** Query of `GET /partners`. Results are in the order of their codes. */
export interface IPartnerListQuery {
  page?: number;
  limit?: number;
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
}

/** Query of `GET /partners/duplicates`: one page of tax codes, in their order. */
export interface IPartnerDuplicateQuery {
  page?: number;
  limit?: number;
}

/** Partners that carry the same tax code, likely one party entered twice. */
export interface IPartnerDuplicateGroup {
  taxCode: string;
  /** Two or more, merged partners left out, in the order of their codes. */
  partners: IPartner[];
}

/**
 * Body of `POST /partners/:id/merge`, where `:id` is the partner kept. Each source becomes
 * `MERGED` and read-only, and the partner kept takes the active groups and bank accounts it
 * lacks. Refused with `PARTNER_MERGED` when one of the partners is already merged,
 * `PARTNER_CODE_CHANGE_PENDING` when a source waits for a code change, and
 * `PARTNER_MERGE_INVALID` when a source is one of our own companies or is the partner kept.
 */
export interface IMergePartnersInput {
  sourceIds: string[];
}

/**
 * Body of `POST /partners/:id/aliases`: one more name the partner is known by, such as the name a
 * user typed before choosing this partner with "Dùng đối tác này". A name the partner already
 * carries, as its name or as an alias (case and spaces ignored), changes nothing and is no error.
 * Answers with the partner. Refused with `PARTNER_MERGED` when the partner is merged.
 */
export interface IAddPartnerAliasInput {
  name: string;
}

/** A bank account of a partner. `GET /partners/:id/bank-accounts` lists the default one first. */
export interface IPartnerBankAccount {
  id: string;
  bank: IBank;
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
 * Body of `POST /partners/:id/bank-accounts`. The account number is stored without its spaces.
 * The same bank and number twice on one partner is refused with `PARTNER_BANK_ACCOUNT_TAKEN`.
 * `isDefault` (default `false`) takes the default from the account that had it. Refused with
 * `PARTNER_MERGED` when the partner is merged, as are a change and a removal.
 */
export interface ICreatePartnerBankAccountInput {
  bankId: string;
  accountNo: string;
  accountHolder: string;
  branch?: string | null;
  isDefault?: boolean;
}

/**
 * Body of `PATCH /partners/:id/bank-accounts/:accountId`. The bank and the number do not change:
 * another account is a new one. An account made inactive stops being the default. Making an
 * inactive account the default is refused with `PARTNER_BANK_ACCOUNT_INACTIVE`, unless the same
 * body makes it active again.
 */
export interface IUpdatePartnerBankAccountInput {
  accountHolder?: string;
  branch?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
}

export interface IPartnerGroup {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  /** Partners in the group, whatever their status. */
  partnerCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Body of `POST /partner-groups`. */
export interface ICreatePartnerGroupInput {
  code: string;
  name: string;
}

/** Body of `PATCH /partner-groups/:id`. An inactive group keeps its partners but takes no new one. */
export interface IUpdatePartnerGroupInput {
  code?: string;
  name?: string;
  isActive?: boolean;
}

/** Query of `GET /partner-groups`. Results are in the order of their codes. */
export interface IPartnerGroupListQuery {
  page?: number;
  limit?: number;
  /** Part of the code or the name, case ignored. */
  q?: string;
  isActive?: boolean;
}
