import { ECatalogStatus } from './account';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';
import { EExpenseItemStatus, EExpenseNature } from './expense-item';

/**
 * FIN-02 projects (UC 4.15): the projects of one company and the sub items of each project, the
 * third level of expense items (QT-38 b). Their types match the enums Prisma generates.
 */

/** Bảng 4.15 dòng 8, QT-58. */
export const EProjectStatus = {
  InProgress: 'IN_PROGRESS',
  Closed: 'CLOSED',
} as const;

export type EProjectStatus = (typeof EProjectStatus)[keyof typeof EProjectStatus];

/** A sub item is Đang dùng or Ngừng dùng, like the other catalogues (QT-02). */
export const EProjectSubItemStatus = ECatalogStatus;

export type EProjectSubItemStatus = ECatalogStatus;

/** FIN-02 mục 2.3 dòng 15. */
export const PROJECT_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;

/** Bảng 4.15, 4.15b. */
export const PROJECT_CODE_MAX_LENGTH = 30;
export const PROJECT_NAME_MAX_LENGTH = 255;
export const PROJECT_SUB_ITEM_CODE_MAX_LENGTH = 30;
export const PROJECT_SUB_ITEM_NAME_MAX_LENGTH = 255;

export interface IProjectCustomer {
  id: string;
  code: string;
  name: string;
}

export interface IProjectManager {
  id: string;
  fullName: string;
  /** Locked, or resigned at the company: shown with the label "Đã nghỉ" (Bảng 4.15 dòng 5). */
  isResigned: boolean;
}

/** A project as the list of the working company shows it. Dates are `YYYY-MM-DD`. */
export interface IProject {
  id: string;
  code: string;
  name: string;
  /** Null: an internal project (QT-40 b). */
  customer: IProjectCustomer | null;
  manager: IProjectManager | null;
  startDate: string | null;
  endDate: string | null;
  status: EProjectStatus;
  /** On a journal line: the code is locked and the project is never deleted (QT-58 b). */
  isUsed: boolean;
  updatedAt: string;
}

/** The expense item of level 2 a sub item names as its cost type (QT-39 d). */
export interface IProjectCostType {
  id: string;
  code: string;
  name: string;
  status: EExpenseItemStatus;
  isDeductible: boolean;
  /** For a cost type that is not deductible, the reason why (QT-41 b). */
  deductionCondition: string | null;
  /** Names of its required documents, in their order (Bảng 4.15b dòng 7). */
  requiredDocuments: string[];
}

export interface IProjectSubItem {
  id: string;
  code: string;
  name: string;
  costType: IProjectCostType;
  status: EProjectSubItemStatus;
  /** On a journal line: the code is locked, it is stopped instead of deleted (QT-02). */
  isUsed: boolean;
  updatedAt: string;
}

export interface IProjectDetail extends IProject {
  subItems: IProjectSubItem[];
}

/** What "Chi phí cho dự án" gives every sub item, read only (Bảng 4.15b dòng 2, 6). */
export interface IProjectCostItem {
  code: string;
  name: string;
  nature: EExpenseNature;
  suggestedAccount: { code: string; name: string } | null;
}

/** The choices of the project and sub item forms. */
export interface IProjectFormOptions {
  /** Active partners marked as customers (4.15 bước 2). */
  customers: IProjectCustomer[];
  /** Active users of the working company (Bảng 4.15 dòng 5). */
  managers: IProjectManager[];
  /** Active expense items of level 2 other than "Chi phí cho dự án" (4.15 hạng mục con bước 1). */
  costTypes: IProjectCostType[];
  projectCost: IProjectCostItem;
}

export interface ISaveProjectInput {
  code: string;
  name: string;
  customerPartnerId: string | null;
  managerUserId: string | null;
  startDate: string | null;
  endDate: string | null;
}

export interface IUpdateProjectInput extends ISaveProjectInput {
  /** The `updatedAt` the form read: another save in between refuses this one. */
  expectedUpdatedAt: string;
}

export interface ISaveProjectSubItemInput {
  code: string;
  name: string;
  costTypeId: string;
}

export interface IUpdateProjectSubItemInput extends ISaveProjectSubItemInput {
  /** The `updatedAt` the form read: another save in between refuses this one. */
  expectedUpdatedAt: string;
}
