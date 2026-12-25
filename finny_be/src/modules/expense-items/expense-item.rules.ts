import {
  COST_OF_SALES_ACCOUNT_CODES,
  ECostElement,
  EDocumentRequiredAt,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EApiErrorCode,
  foldSearchText,
  IExpenseItemDocument,
  needsCostElement,
  OTHER_EXPENSE_ACCOUNT_CODE,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';

/** A refusal: the code the frontend branches on, and what its text names. */
export interface IExpenseItemConflict {
  code: EApiErrorCode;
  mentions: string[];
}

export interface IExpenseParentFacts {
  code: string;
  level: number;
  status: EExpenseItemStatus;
}

/** An item as the activation and status rules read it. */
export interface IExpenseItemFacts {
  code: string;
  name: string;
  level: number;
  status: EExpenseItemStatus;
  isSystem: boolean;
  isUsed: boolean;
  isDeductible: boolean;
  legalBasis: string | null;
  deductionCondition: string | null;
  documents: readonly { isRequired: boolean }[];
  parent: IExpenseParentFacts | null;
}

/** What tells the items Finny loads from the others. */
type TCurrentItem = Pick<IExpenseItemFacts, 'code' | 'isSystem'> | null;

/** What a save sends, once the parent and the account are read (4.8 bước 5). */
export interface IExpenseSaveFacts {
  nature: EExpenseNature;
  costElement: ECostElement | null;
  /** `isKept`: the item already suggests it, so a stopped one stays (QT-02 b). */
  account: { code: string; isShared: boolean; isActive: boolean; isKept: boolean } | null;
  parent: IExpenseParentFacts | null;
  /** The item stays under the group it is in: a stopped group does not refuse the edit. */
  isParentKept: boolean;
  documentNames: readonly string[];
  /** The item edited, `null` for a new one. */
  current: TCurrentItem;
}

const { Active, Inactive, NotActivated } = EExpenseItemStatus;

const conflict = (code: EApiErrorCode, mentions: string[] = []): IExpenseItemConflict => ({
  code,
  mentions,
});

const hasText = (value: string | null): boolean => (value ?? '').trim() !== '';

const isUnder = (accountCode: string, root: string): boolean => accountCode.startsWith(root);

const isProjectCost = (item: Pick<IExpenseItemFacts, 'code' | 'isSystem'>): boolean =>
  item.isSystem && item.code === PROJECT_COST_ITEM_CODE;

/** Sửa, xóa 2c: the groups CP, NS are named; LUONG has the common sentence (QT-93 h). */
const systemLocked = (item: IExpenseItemFacts): IExpenseItemConflict =>
  item.level === 1
    ? conflict(EApiErrorCode.ExpenseItemSystemGroupLocked, [item.name])
    : conflict(EApiErrorCode.ExpenseItemSystemLocked);

const statusChanged = (item: IExpenseItemFacts): IExpenseItemConflict =>
  conflict(EApiErrorCode.ExpenseItemStatusChanged, [item.code, item.status]);

/** QT-39, QT-40 a, QT-04: the nature, its cost element and the suggested account agree. */
const findNatureConflict = ({
  nature,
  costElement,
  account,
  current,
}: IExpenseSaveFacts): IExpenseItemConflict | null => {
  if (needsCostElement(nature, current) && costElement === null) {
    return conflict(EApiErrorCode.ExpenseItemCostElementRequired);
  }
  if (!account) {
    return null;
  }
  if (!account.isShared) {
    return conflict(EApiErrorCode.ExpenseItemAccountNotShared);
  }
  if (!account.isActive && !account.isKept) {
    return conflict(EApiErrorCode.ExpenseItemAccountInactive, [account.code]);
  }
  const isSellingOrAdmin = nature === EExpenseNature.Selling || nature === EExpenseNature.Admin;
  if (isSellingOrAdmin && COST_OF_SALES_ACCOUNT_CODES.some((root) => isUnder(account.code, root))) {
    return conflict(EApiErrorCode.ExpenseItemAccountNotForNature);
  }
  if (nature === EExpenseNature.Other && !isUnder(account.code, OTHER_EXPENSE_ACCOUNT_CODE)) {
    return conflict(EApiErrorCode.ExpenseItemOtherNeeds811);
  }
  return null;
};

/** 4.8 bước 5, in the order of the flow: 5c, then 5d, 5e, 5g, then 5f. 5a, 5b, 5b1 are the DTO's and the database's. */
export const findSaveConflict = (facts: IExpenseSaveFacts): IExpenseItemConflict | null => {
  const { parent, documentNames, isParentKept } = facts;
  if (parent && parent.level !== 1) {
    return conflict(EApiErrorCode.ExpenseItemParentNotGroup);
  }
  if (parent?.status === Inactive && !isParentKept) {
    return conflict(EApiErrorCode.ExpenseItemParentInactive, [parent.code]);
  }
  const natureConflict = findNatureConflict(facts);
  if (natureConflict) {
    return natureConflict;
  }
  const folded = documentNames.map(foldSearchText);
  return new Set(folded).size === folded.length
    ? null
    : conflict(EApiErrorCode.ExpenseItemDocumentNameTaken);
};

/**
 * QT-41 b, d: what an item of level 2 lacks to be in use. A group needs nothing more, nor does an
 * item Finny loads: it never goes through activation.
 */
export const findMissing = (item: IExpenseItemFacts): EExpenseItemMissing[] => {
  if (item.level === 1 || item.isSystem) {
    return [];
  }
  const missing: EExpenseItemMissing[] = [];
  if (!hasText(item.legalBasis)) {
    missing.push(EExpenseItemMissing.LegalBasis);
  }
  if (!hasText(item.deductionCondition)) {
    missing.push(
      item.isDeductible
        ? EExpenseItemMissing.DeductionCondition
        : EExpenseItemMissing.NonDeductibleReason,
    );
  }
  if (item.isDeductible && !item.documents.some((document) => document.isRequired)) {
    missing.push(EExpenseItemMissing.RequiredDocument);
  }
  return missing;
};

/** 4.9 luồng chính: 2a, then 2b (QT-41 h). */
export const findActivateConflict = (item: IExpenseItemFacts): IExpenseItemConflict | null => {
  if (item.status !== NotActivated) {
    return statusChanged(item);
  }
  const missing = findMissing(item);
  if (missing.length > 0) {
    return conflict(EApiErrorCode.ExpenseItemActivationIncomplete, [item.code, ...missing]);
  }
  return item.parent && item.parent.status !== Active
    ? conflict(EApiErrorCode.ExpenseItemParentNotActive, [item.parent.code])
    : null;
};

/** Ngừng dùng 1c, then 1a. */
export const findDeactivateConflict = (
  item: IExpenseItemFacts,
  activeChildren: number,
): IExpenseItemConflict | null => {
  if (isProjectCost(item)) {
    return conflict(EApiErrorCode.ExpenseItemProjectCostCannotDeactivate);
  }
  if (item.status !== Active) {
    return statusChanged(item);
  }
  return activeChildren > 0
    ? conflict(EApiErrorCode.ExpenseItemGroupHasActiveItems, [item.code, String(activeChildren)])
    : null;
};

/** Dùng lại 3a, then 3b. */
export const findReactivateConflict = (item: IExpenseItemFacts): IExpenseItemConflict | null => {
  if (item.status !== Inactive) {
    return statusChanged(item);
  }
  const missing = findMissing(item);
  if (missing.length > 0) {
    return conflict(EApiErrorCode.ExpenseItemReactivationIncomplete, [item.code, ...missing]);
  }
  return item.parent?.status === Inactive
    ? conflict(EApiErrorCode.ExpenseItemParentStopped, [item.parent.code])
    : null;
};

/** Sửa 2c (QT-38 d), the codes that never change (issue #41, QT-02), 1a (QT-41 c), QT-41 h. */
export const findUpdateConflict = (
  current: IExpenseItemFacts,
  sent: { code: string; parentCode: string | null },
  after: IExpenseItemFacts,
): IExpenseItemConflict | null => {
  if (isProjectCost(current)) {
    return conflict(EApiErrorCode.ExpenseItemProjectCostLocked);
  }
  if (sent.code !== current.code) {
    if (current.isSystem) {
      return systemLocked(current);
    }
    if (current.isUsed) {
      return conflict(EApiErrorCode.ExpenseItemCodeLocked);
    }
  }
  if (current.status !== Active) {
    return null;
  }
  if (findMissing(after).length > 0) {
    return conflict(
      after.isDeductible
        ? EApiErrorCode.ExpenseItemActiveIncomplete
        : EApiErrorCode.ExpenseItemActiveNotDeductibleIncomplete,
    );
  }
  // QT-41 h: an item in use stays under a group in use.
  return after.parent && after.parent.status !== Active
    ? conflict(EApiErrorCode.ExpenseItemParentNotActive, [after.parent.code])
    : null;
};

/** Xóa 2c, the items Finny loads, 2a (QT-02), then 2b. */
export const findDeleteConflict = (
  item: IExpenseItemFacts,
  children: number,
): IExpenseItemConflict | null => {
  if (isProjectCost(item)) {
    return conflict(EApiErrorCode.ExpenseItemProjectCostLocked);
  }
  if (item.isSystem) {
    return systemLocked(item);
  }
  if (item.isUsed) {
    return conflict(EApiErrorCode.ExpenseItemInUse);
  }
  return children > 0
    ? conflict(EApiErrorCode.ExpenseItemGroupHasItems, [item.code, String(children)])
    : null;
};

const trimOrNull = (value: string | null): string | null => {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};

interface ISaveDataInput {
  nature: EExpenseNature;
  costElement: ECostElement | null;
  legalBasis: string | null;
  deductionCondition: string | null;
  documents: readonly IExpenseItemDocument[];
}

/**
 * What is stored of a save: a cost element only where one is required (Bảng 4.8a dòng 6), and
 * "Cần có lúc" only for a required document, Lúc nộp phiếu unless chosen (QT-42 c).
 */
export const composeSaveData = (
  { nature, costElement, legalBasis, deductionCondition, documents }: ISaveDataInput,
  current: TCurrentItem,
) => ({
  costElement: needsCostElement(nature, current) ? costElement : null,
  legalBasis: trimOrNull(legalBasis),
  deductionCondition: trimOrNull(deductionCondition),
  documents: documents.map(({ name, isRequired, sortOrder, requiredAt }) => ({
    name: name.trim(),
    isRequired,
    sortOrder,
    requiredAt: isRequired ? (requiredAt ?? EDocumentRequiredAt.OnSubmit) : null,
  })),
});
