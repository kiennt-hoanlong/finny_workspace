import { EApiErrorCode } from './api-error';
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';

/**
 * FIN-02 expense items (UC 4.8, 4.9): groups (level 1) and items (level 2), shared by the whole
 * group. Their types match the enums Prisma generates.
 */

/** QT-39 a. */
export const EExpenseNature = {
  DirectService: 'DIRECT_SERVICE',
  Selling: 'SELLING',
  Admin: 'ADMIN',
  Other: 'OTHER',
} as const;

export type EExpenseNature = (typeof EExpenseNature)[keyof typeof EExpenseNature];

/** QT-39 b: `needsCostElement` says when one is required. */
export const ECostElement = {
  DirectMaterial: 'DIRECT_MATERIAL',
  DirectLabor: 'DIRECT_LABOR',
  Overhead: 'OVERHEAD',
} as const;

export type ECostElement = (typeof ECostElement)[keyof typeof ECostElement];

/** QT-41 a, QT-02 d. */
export const EExpenseItemStatus = {
  NotActivated: 'NOT_ACTIVATED',
  Active: 'ACTIVE',
  Inactive: 'INACTIVE',
} as const;

export type EExpenseItemStatus = (typeof EExpenseItemStatus)[keyof typeof EExpenseItemStatus];

/** Bảng 4.8b dòng 4: only declared, Finny does not check files against it yet (QT-42 c). */
export const EDocumentRequiredAt = {
  OnSubmit: 'ON_SUBMIT',
  OnPosting: 'ON_POSTING',
} as const;

export type EDocumentRequiredAt = (typeof EDocumentRequiredAt)[keyof typeof EDocumentRequiredAt];

/** What an item of level 2 lacks to be activated or used again (4.9 2a, 3a), in the order named. */
export const EExpenseItemMissing = {
  LegalBasis: 'LEGAL_BASIS',
  DeductionCondition: 'DEDUCTION_CONDITION',
  /** The same field of an item that is not deductible: why it is not (QT-41 b). */
  NonDeductibleReason: 'NON_DEDUCTIBLE_REASON',
  RequiredDocument: 'REQUIRED_DOCUMENT',
} as const;

export type EExpenseItemMissing = (typeof EExpenseItemMissing)[keyof typeof EExpenseItemMissing];

/** FIN-02 mục 2.3 dòng 15: the rule every catalogue code follows. */
export const EXPENSE_ITEM_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;

/** Bảng 4.8a, 4.8b. */
export const EXPENSE_ITEM_CODE_MAX_LENGTH = 30;
export const EXPENSE_ITEM_NAME_MAX_LENGTH = 255;
export const EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH = 255;
/** The spec gives "Thứ tự hiển thị" no limit; three digits are enough for one item. */
export const EXPENSE_ITEM_DOCUMENT_MAX_ORDER = 999;

/** QT-38 d, e1 and issue #41: loaded by Finny, their codes never change and they are never deleted. */
export const PROJECT_COST_GROUP_CODE = 'CP';
export const PROJECT_COST_ITEM_CODE = 'CP-DUAN';
export const PAYROLL_GROUP_CODE = 'NS';
export const PAYROLL_ITEM_CODE = 'LUONG';

/**
 * QT-39 b, Bảng 4.8a dòng 6: a direct service item or group has a cost element, except the group CP
 * and "Chi phí cho dự án". `current` is the item edited, `null` for a new one.
 */
export const needsCostElement = (
  nature: EExpenseNature,
  current: { code: string; isSystem: boolean } | null,
): boolean =>
  nature === EExpenseNature.DirectService &&
  !(
    current?.isSystem &&
    (current.code === PROJECT_COST_GROUP_CODE || current.code === PROJECT_COST_ITEM_CODE)
  );

/** 4.8 bước 3: the account a cost element suggests. */
export const COST_ELEMENT_ACCOUNT_CODES: Readonly<Record<ECostElement, string>> = {
  [ECostElement.DirectMaterial]: '621',
  [ECostElement.DirectLabor]: '622',
  [ECostElement.Overhead]: '627',
};

/** QT-40 a: a selling or administrative item never suggests these accounts, nor their children. */
export const COST_OF_SALES_ACCOUNT_CODES = ['154', '632'] as const;

/** QT-39 c: an "other" item suggests 811 or one of its children. */
export const OTHER_EXPENSE_ACCOUNT_CODE = '811';

/** 4.8 5e, 5g: why an item of `nature` cannot suggest the account, or `null`. */
export const findExpenseAccountRefusal = (
  nature: EExpenseNature,
  accountCode: string,
): EApiErrorCode | null => {
  const isSellingOrAdmin = nature === EExpenseNature.Selling || nature === EExpenseNature.Admin;
  if (
    isSellingOrAdmin &&
    COST_OF_SALES_ACCOUNT_CODES.some((root) => accountCode.startsWith(root))
  ) {
    return EApiErrorCode.ExpenseItemAccountNotForNature;
  }
  return nature === EExpenseNature.Other && !accountCode.startsWith(OTHER_EXPENSE_ACCOUNT_CODE)
    ? EApiErrorCode.ExpenseItemOtherNeeds811
    : null;
};

export interface IExpenseItemDocument {
  name: string;
  isRequired: boolean;
  sortOrder: number;
  /** Only for a required document. */
  requiredAt: EDocumentRequiredAt | null;
}

export interface IExpenseItemAccount {
  id: string;
  code: string;
  name: string;
}

/** An expense item as the catalogue shows it, with its documents. */
export interface IExpenseItem {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  level: number;
  nature: EExpenseNature;
  costElement: ECostElement | null;
  suggestedAccount: IExpenseItemAccount | null;
  isDeductible: boolean;
  /** CP, CP-DUAN, NS, LUONG: the code never changes and the item is never deleted. */
  isSystem: boolean;
  legalBasis: string | null;
  /** For an item that is not deductible, the reason why (QT-41 b). */
  deductionCondition: string | null;
  status: EExpenseItemStatus;
  /** On a journal line or another catalogue: the code is locked and it is not deleted (QT-02). */
  isUsed: boolean;
  /** What it still lacks to be activated; empty for a group. */
  missing: EExpenseItemMissing[];
  documents: IExpenseItemDocument[];
  updatedAt: string;
}

export interface ISaveExpenseItemInput {
  code: string;
  name: string;
  parentId: string | null;
  nature: EExpenseNature;
  costElement: ECostElement | null;
  suggestedAccountId: string | null;
  isDeductible: boolean;
  legalBasis: string | null;
  deductionCondition: string | null;
  documents: IExpenseItemDocument[];
}

export interface IUpdateExpenseItemInput extends ISaveExpenseItemInput {
  /** The `updatedAt` the form read: another save in between refuses this one. */
  expectedUpdatedAt: string;
}
