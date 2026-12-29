/**
 * FIN-01 UC 4.6: the legal entities of the group (companies). They are never deleted, only made
 * inactive (QT-16). Adding, editing, uploading evidence and changing the status are for whoever
 * holds the administrator role at the root company, from any working company (QT-32).
 */
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';

import type { ICodedRef } from './partner';

export const ECompanyStatus = {
  Active: 'ACTIVE',
  Inactive: 'INACTIVE',
} as const;

export type ECompanyStatus = (typeof ECompanyStatus)[keyof typeof ECompanyStatus];

/** FIN-01 QT-13: every book on Finny follows Circular 99. */
export const EAccountingRegime = {
  Circular99: 'TT99',
} as const;

export type EAccountingRegime = (typeof EAccountingRegime)[keyof typeof EAccountingRegime];

/** FIN-01 QT-14: every company keeps its books in VND. No request may set another. */
export const COMPANY_CURRENCY = 'VND';

/** FIN-01 Bảng 3.8: every list is paged by 50 rows. */
export const ADMIN_LIST_PAGE_SIZE = 50;

// FIN-01 Bảng 4.6.
export const COMPANY_CODE_MAX_LENGTH = 20;
/** UC 4.6, 4b: letters without marks, digits and - _ . */
export const COMPANY_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;
export const COMPANY_NAME_MAX_LENGTH = 255;
/** The search of the list: no field it looks in is longer than a name. */
export const COMPANY_SEARCH_MAX_LENGTH = COMPANY_NAME_MAX_LENGTH;
export const COMPANY_SHORT_NAME_MAX_LENGTH = 100;
export const COMPANY_ADDRESS_MAX_LENGTH = 500;

/** FIN-01 Bảng 4.6 row 4: ten digits, or ten digits, a dash and three digits (UC 4.6, 4d). */
export const COMPANY_TAX_CODE_PATTERN = /^\d{10}(-\d{3})?$/;

/**
 * An ownership ratio as the API carries it: a percentage written with a dot, at most two decimals
 * (`92`, `92.5`, `92.50`). The form turns the decimal comma the user types into this.
 */
export const OWNERSHIP_RATIO_PATTERN = /^\d{1,3}(\.\d{1,2})?$/;
export const OWNERSHIP_RATIO_MAX = 100;
/** A parent owns more than this (UC 4.6, 4c). */
export const OWNERSHIP_RATIO_PARENT_FLOOR = 50;

/**
 * FIN-01 QT-15 e, f: a percentage of at most 100 with at most two decimals, never rounded.
 * Anything else is refused with `OWNERSHIP_RATIO_INVALID`. A ratio stored before the floor below
 * was a rule is valid and stays.
 */
export const isValidOwnershipRatio = (value: string): boolean =>
  OWNERSHIP_RATIO_PATTERN.test(value) && Number(value) <= OWNERSHIP_RATIO_MAX;

/** Whether a valid ratio makes a parent; otherwise `OWNERSHIP_RATIO_TOO_LOW`. */
export const isParentOwnershipRatio = (value: string): boolean =>
  Number(value) > OWNERSHIP_RATIO_PARENT_FLOOR;

/** FIN-01 QT-36c b: "PDF or image, at most 20 MB". */
export const DUAL_ROLE_EVIDENCE_MAX_BYTES = 20 * 1024 * 1024;

export interface IPersonRef {
  id: string;
  name: string;
}

/** One row of `GET /companies`, in the order of the codes. */
export interface ICompanyListItem {
  id: string;
  code: string;
  name: string;
  taxCode: string | null;
  parent: ICodedRef | null;
  /** As on the detail: two decimals and a dot (`92.00`); `null` without a parent. */
  ownershipRatio: string | null;
  isDualRoleAllowed: boolean;
  /** People holding, here, a pair of roles only dual roles allow (QT-36a); 0 when not allowed. */
  dualRoleHolderCount: number;
  /** Dual roles are allowed but no evidence file is stored: label "Thiếu tệp" (QT-36c a). */
  isEvidenceMissing: boolean;
  status: ECompanyStatus;
}

/** Query of `GET /companies`. Left out, `status` means every status. */
export interface ICompanyListQuery {
  page?: number;
  limit?: number;
  /** Part of a code, a name or a tax code, whatever its case and accents. */
  q?: string;
  status?: ECompanyStatus;
  /** `true`: only the companies whose `isEvidenceMissing` is true (Bảng 3.8). */
  evidenceMissing?: boolean;
}

/** `GET /companies/actions`: what the caller may do on the list. */
export interface ICompanyListActions {
  canCreate: boolean;
}

/**
 * What the caller may do on this company now. Every flag needs the administrator role at the root
 * company (QT-32), an active working company (QT-16.2), and is computed by the backend.
 */
export interface ICompanyActions {
  /** And the company is active (S1e). */
  canEdit: boolean;
  /** And the company is active and allows dual roles (Bảng 3.8). */
  canUploadEvidence: boolean;
  /**
   * And the company is active and is not the root (N1b). Being the working company (N1a) or the
   * parent of an active company (N1c) is answered when the action is sent.
   */
  canDeactivate: boolean;
  /** And the company is inactive. N3a and N3b are answered when the action is sent. */
  canReactivate: boolean;
}

/** A dual-role evidence file (QT-36c), newest first. None is ever removed. */
export interface IDualRoleEvidence {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedByName: string;
  /** The newest one: the file in use. */
  isCurrent: boolean;
}

/** The answer of `GET /companies/:id` and of every write on a company. */
export interface ICompanyDetail {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  taxCode: string | null;
  address: string | null;
  /** The company without a parent (Hoàn Long). It never gets one (QT-15 a). */
  isRoot: boolean;
  parent: ICodedRef | null;
  /** Percentage with two decimals and a dot (`92.00`); `null` without a parent. */
  ownershipRatio: string | null;
  currency: typeof COMPANY_CURRENCY;
  accountingRegime: EAccountingRegime;
  chiefAccountant: IPersonRef | null;
  legalRepresentative: IPersonRef | null;
  isDualRoleAllowed: boolean;
  /** As on the list: people holding a pair of roles only dual roles allow. */
  dualRoleHolderCount: number;
  status: ECompanyStatus;
  evidences: IDualRoleEvidence[];
  /** Sent back with an edit: a save is refused when someone else saved in between. */
  updatedAt: string;
  actions: ICompanyActions;
}

/**
 * Body of `POST /companies`: the fields of the Add dialog. The currency (VND) and the regime
 * (Circular 99) are set by the system. No chief accountant: nobody holds that role at a company
 * not yet created (QT-38), so it is chosen later in the Edit dialog.
 */
export interface ICreateCompanyInput {
  code: string;
  name: string;
  shortName: string | null;
  taxCode: string | null;
  address: string | null;
  parentId: string | null;
  ownershipRatio: string | null;
  legalRepresentativeId: string | null;
  isDualRoleAllowed: boolean;
  /**
   * The `storedFileId` of an evidence file the caller just uploaded; only with dual roles allowed.
   * Without one the company is saved and shows "Thiếu tệp" (S1f).
   */
  evidenceFileId?: string | null;
}

/**
 * Body of `PATCH /companies/:id`: every field of the Edit dialog. The code, the currency and the
 * regime never change, so a body that carries them is refused.
 */
export interface IUpdateCompanyInput {
  name: string;
  shortName: string | null;
  taxCode: string | null;
  address: string | null;
  /** `null` for the root company, required for any other. */
  parentId: string | null;
  ownershipRatio: string | null;
  chiefAccountantId: string | null;
  legalRepresentativeId: string | null;
  isDualRoleAllowed: boolean;
  /** As on `ICreateCompanyInput`: a new evidence file; the ones before it are kept. */
  evidenceFileId?: string | null;
  /** `updatedAt` of the detail the form was opened with. */
  updatedAt: string;
}

/** Body of `POST /companies/:id/evidences`: a new evidence file (edit flow, step 3). */
export interface IAddCompanyEvidenceInput {
  /** The `storedFileId` the upload answered. */
  evidenceFileId: string;
}

/** A person to choose in the Edit dialog. */
export interface IPersonOption {
  id: string;
  name: string;
  /** Only the person the field names now can be locked: kept until replaced (S1d, QT-38 d). */
  isLocked: boolean;
}

/** `GET /companies/form-options`: what the Add dialog chooses from. */
export interface ICompanyCreateOptions {
  /** Active companies. */
  parentCompanies: ICodedRef[];
  /** Active users. */
  legalRepresentatives: IPersonOption[];
}

/** `GET /companies/:id/form-options`: what the Edit dialog chooses from. */
export interface ICompanyEditOptions {
  /** Active companies other than this one and those below it; empty for the root company. */
  parentCompanies: ICodedRef[];
  /** Active users holding that role at this company (S1d), plus the current chief accountant. */
  chiefAccountants: IPersonOption[];
  /** Active users, plus the current legal representative when locked. */
  legalRepresentatives: IPersonOption[];
}

/** `GET /companies/:id/deactivation-preview`: what the confirmation dialog states. */
export interface ICompanyDeactivationPreview {
  /** Sessions working in this company now, all ended by the deactivation (QT-16.2 a). */
  openSessionCount: number;
  /** Periods that ended before today and are not locked, as `YYYY-MM`, oldest first. */
  openPeriods: string[];
}
