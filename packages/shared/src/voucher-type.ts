import { ECatalogStatus } from './account';
import { EAuditModule } from './audit-log';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';
import { ENumberResetCycle } from './numbering';

/**
 * FIN-02 voucher types and their attachment rules (UC 4.10). A type is shared by the whole group;
 * an attachment rule is shared, or a company's own (QT-46). Values match the Prisma enum
 * `RetentionPeriod`.
 */

/** QT-44. */
export const ERetentionPeriod = {
  FiveYears: 'FIVE_YEARS',
  TenYears: 'TEN_YEARS',
  Permanent: 'PERMANENT',
} as const;

export type ERetentionPeriod = (typeof ERetentionPeriod)[keyof typeof ERetentionPeriod];

/** From short to long: a type with documents never moves left (3h). */
export const RETENTION_PERIODS: readonly ERetentionPeriod[] = [
  ERetentionPeriod.FiveYears,
  ERetentionPeriod.TenYears,
  ERetentionPeriod.Permanent,
];

/** Bảng 4.10a. */
export const VOUCHER_TYPE_CODE_MAX_LENGTH = 30;
/** FIN-02 mục 2.3 dòng 15: letters without marks, digits, `-`, `_`, `.`. */
export const VOUCHER_TYPE_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;
export const VOUCHER_TYPE_NAME_MAX_LENGTH = 200;
export const VOUCHER_TYPE_TT99_FORM_MAX_LENGTH = 20;

/** QT-76: the type loaded by the system for entries without an outside document. */
export const SYSTEM_VOUCHER_TYPE_CODE = 'PKT';

/** The status filter of the list: one status, or both. Default `ACTIVE` (4.10 bước 1). */
export const EVoucherTypeStatusFilter = {
  Active: ECatalogStatus.Active,
  Inactive: ECatalogStatus.Inactive,
  All: 'ALL',
} as const;

export type EVoucherTypeStatusFilter =
  (typeof EVoucherTypeStatusFilter)[keyof typeof EVoucherTypeStatusFilter];

export interface IVoucherTypeListQuery {
  /** Code or name, ignoring marks and case. */
  search?: string;
  moduleCode?: EAuditModule;
  status?: EVoucherTypeStatusFilter;
}

/** Bảng 4.10b: the shared rule (no company) or a company's own. */
export interface IVoucherAttachmentRule {
  id: string;
  company: { id: string; name: string } | null;
  attachmentRequired: boolean;
  note: string | null;
  /** QT-46 e: the day it was last turned on; documents dated before it need no file. */
  requiredSince: string | null;
  updatedAt: string;
}

/** A row of the list (4.10 bước 1). */
export interface IVoucherType {
  id: string;
  code: string;
  name: string;
  defaultPrefix: string | null;
  suggestedPattern: string;
  suggestedSeqLength: number;
  defaultResetCycle: ENumberResetCycle;
  moduleCode: EAuditModule | null;
  tt99FormNo: string | null;
  isCustomForm: boolean;
  retention: ERetentionPeriod;
  isDirectPosting: boolean;
  /** QT-76: Phiếu kế toán, never stopped or deleted, its custom form locked. */
  isSystem: boolean;
  status: ECatalogStatus;
  /** The shared rule. */
  attachmentRequired: boolean;
  /** QT-02: some record points at it; the code is locked and it is not deleted. */
  isUsed: boolean;
  /** 3h: an entry uses it; its retention never shortens. */
  hasDocuments: boolean;
  updatedAt: string;
}

export interface IVoucherTypeDetail extends IVoucherType {
  /** The shared rule first, then the companies' own by company name. */
  attachmentRules: IVoucherAttachmentRule[];
}

/** Bảng 4.10a. Empty pattern and length are saved as the defaults (QT-43 d). */
export interface IVoucherTypeInput {
  code: string;
  name: string;
  defaultPrefix: string | null;
  moduleCode: EAuditModule | null;
  tt99FormNo: string | null;
  isCustomForm: boolean;
  /** `null` before one is chosen: refused with 3c. */
  retention: ERetentionPeriod | null;
  isDirectPosting: boolean;
  defaultResetCycle: ENumberResetCycle;
  suggestedPattern: string | null;
  suggestedSeqLength: number | null;
  /** 3b: "Vẫn lưu" or "Khai báo quy chế" was chosen in the warning. */
  acknowledgeMissingRegulation?: boolean;
  /** 3b: "Khai báo quy chế" was chosen, not "Vẫn lưu" (only "Vẫn lưu" goes in QT-85). */
  isDeclaringRegulation?: boolean;
}

export interface IUpdateVoucherTypeInput extends IVoucherTypeInput {
  /** The `updatedAt` the edit began on: another save in between refuses this one. */
  expectedUpdatedAt: string;
}

export interface IVoucherAttachmentRuleInput {
  attachmentRequired: boolean;
  note: string | null;
}

export interface IUpdateVoucherAttachmentRuleInput extends IVoucherAttachmentRuleInput {
  /** The `updatedAt` the form read: another save in between refuses this one. */
  expectedUpdatedAt: string;
}

/** 4.10 bước 5: a company's own rule. */
export interface IVoucherAttachmentRuleCreateInput extends IVoucherAttachmentRuleInput {
  companyId: string;
}
