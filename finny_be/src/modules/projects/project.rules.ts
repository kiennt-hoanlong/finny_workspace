import {
  EApiErrorCode,
  ECatalogStatus,
  EExpenseItemStatus,
  EProjectStatus,
  EProjectSubItemStatus,
  PROJECT_CODE_PATTERN,
  PROJECT_COST_ITEM_CODE,
} from '@finny/shared';

/** A refusal: the code the frontend branches on, and what its text names. */
export interface IProjectConflict {
  code: EApiErrorCode;
  mentions: string[];
}

/** A project as the rules read it. */
export interface IProjectFacts {
  code: string;
  status: EProjectStatus;
  /** Null: an internal project (QT-40 b). */
  customerPartnerId: string | null;
  /** On a journal line (QT-58 b). */
  isUsed: boolean;
}

/** A value of a picker sent with a save. */
export interface IPickedFacts {
  /** Nothing is chosen, or the record already has this value (QT-02 b). */
  isKept: boolean;
  /** The picker offers it now. */
  isSelectable: boolean;
}

/** What a project save sends, once the customer and the manager are read. Dates are `YYYY-MM-DD`. */
export interface IProjectSaveFacts {
  startDate: string | null;
  endDate: string | null;
  customer: IPickedFacts;
  manager: IPickedFacts;
}

export interface ISubItemFacts {
  code: string;
  name: string;
  status: EProjectSubItemStatus;
  /** On a journal line (QT-02 a). */
  isUsed: boolean;
}

/** The expense item a sub item names as its cost type (QT-39 d). */
export interface ICostTypeFacts {
  code: string;
  name: string;
  level: number;
  status: EExpenseItemStatus;
}

const conflict = (code: EApiErrorCode, mentions: string[] = []): IProjectConflict => ({
  code,
  mentions,
});

/** The codes a form answers with when its code or name is wrong. */
export interface ITextFieldCodes {
  required: EApiErrorCode;
  invalidCode: EApiErrorCode;
}

/**
 * 3c, Hạng mục con 3c and mục 2.3 dòng 15, for a request sent around the form: the empty field
 * first (the code before the name), then a code character outside the rule. Values come trimmed.
 */
export const findTextFieldConflict = (
  { code, name }: { code: string; name: string },
  codes: ITextFieldCodes,
): IProjectConflict | null => {
  if (code === '') return conflict(codes.required, ['code']);
  if (name === '') return conflict(codes.required, ['name']);
  return PROJECT_CODE_PATTERN.test(code) ? null : conflict(codes.invalidCode);
};

/** Nothing chosen, or the value the record already has: kept even when no longer offered. */
export const isChoiceKept = (sentId: string | null, currentId: string | null): boolean =>
  sentId === null || sentId === currentId;

const isPickAllowed = ({ isKept, isSelectable }: IPickedFacts): boolean => isKept || isSelectable;

/**
 * 4.15 bước 3 after 3c and 3a: 3b (an end on the start day is fine), then the customer (bước 2)
 * and the manager (Bảng 4.15 dòng 5). A value the project already has stays (QT-02 b).
 */
export const findProjectSaveConflict = ({
  startDate,
  endDate,
  customer,
  manager,
}: IProjectSaveFacts): IProjectConflict | null => {
  // `YYYY-MM-DD` compares as text in calendar order.
  if (startDate !== null && endDate !== null && endDate < startDate) {
    return conflict(EApiErrorCode.ProjectEndBeforeStart);
  }
  if (!isPickAllowed(customer)) {
    return conflict(EApiErrorCode.ProjectCustomerNotSelectable);
  }
  return isPickAllowed(manager) ? null : conflict(EApiErrorCode.ProjectManagerNotSelectable);
};

/** Luồng sửa bước 1, QT-93 h: the code of a project with journal entries never changes. */
export const findProjectCodeLock = (
  current: Pick<IProjectFacts, 'code' | 'isUsed'>,
  sentCode: string,
): IProjectConflict | null =>
  current.isUsed && sentCode !== current.code ? conflict(EApiErrorCode.ProjectCodeLocked) : null;

/** Bảng 4.15 dòng 4: the save takes the customer away, which a project with entries refuses. */
export const isCustomerCleared = (currentId: string | null, sentId: string | null): boolean =>
  currentId !== null && sentId === null;

export const projectCustomerRequired = ({ code }: Pick<IProjectFacts, 'code'>): IProjectConflict =>
  conflict(EApiErrorCode.ProjectCustomerRequired, [code]);

/** What a save changes besides the name. Dates are `YYYY-MM-DD`. */
export interface IProjectLockedFields {
  code: string;
  customerPartnerId: string | null;
  managerUserId: string | null;
  startDate: string | null;
  endDate: string | null;
}

/** Hạng mục con bước 4: a closed project changes its name only. */
export const findProjectClosedLock = (
  status: EProjectStatus,
  current: IProjectLockedFields,
  sent: IProjectLockedFields,
): IProjectConflict | null => {
  const isChanged =
    sent.code !== current.code ||
    sent.customerPartnerId !== current.customerPartnerId ||
    sent.managerUserId !== current.managerUserId ||
    sent.startDate !== current.startDate ||
    sent.endDate !== current.endDate;
  return status === EProjectStatus.Closed && isChanged
    ? conflict(EApiErrorCode.ProjectClosedNameOnly)
    : null;
};

/** FIN-01 mục 6 dòng 12: someone else has moved the project already. */
export const projectStatusChanged = ({
  code,
  status,
}: Pick<IProjectFacts, 'code' | 'status'>): IProjectConflict =>
  conflict(EApiErrorCode.ProjectStatusChanged, [code, status]);

/** 5a (QT-58 b). */
export const findProjectDeleteConflict = ({ isUsed }: IProjectFacts): IProjectConflict | null =>
  isUsed ? conflict(EApiErrorCode.ProjectInUse) : null;

/** Hạng mục con 1c, then 1d (QT-58 c, QT-40 b): only a project in progress with a customer. */
export const findSubItemHostConflict = (project: IProjectFacts): IProjectConflict | null => {
  if (project.status !== EProjectStatus.InProgress) {
    return conflict(EApiErrorCode.ProjectClosed, [project.code]);
  }
  return project.customerPartnerId === null
    ? conflict(EApiErrorCode.ProjectInternal, [project.code])
    : null;
};

/**
 * Hạng mục con bước 2, 4: under a closed project a sub item changes its name only; otherwise 1d,
 * as in bước 1.
 */
export const findSubItemEditConflict = (
  project: IProjectFacts,
  current: { code: string; costTypeId: string },
  sent: { code: string; costTypeId?: string | null },
): IProjectConflict | null => {
  if (project.status !== EProjectStatus.Closed) {
    return findSubItemHostConflict(project);
  }
  return sent.code === current.code && sent.costTypeId === current.costTypeId
    ? null
    : conflict(EApiErrorCode.ProjectClosedNameOnly);
};

/**
 * Hạng mục con 1e, then 1h, then 1f (QT-39 d). `isChosen`: the cost type is picked now, not the
 * one the sub item already has; a kept one that was stopped since stays (1g).
 */
export const findCostTypeConflict = (
  costType: ICostTypeFacts | null,
  isChosen: boolean,
): IProjectConflict | null => {
  if (!costType) {
    return conflict(EApiErrorCode.ProjectSubItemCostTypeRequired);
  }
  if (costType.code === PROJECT_COST_ITEM_CODE || costType.level !== 2) {
    return conflict(EApiErrorCode.ProjectSubItemCostTypeNotItem);
  }
  return isChosen && costType.status !== EExpenseItemStatus.Active
    ? conflict(EApiErrorCode.ProjectSubItemCostTypeNotActive, [
        costType.code,
        costType.name,
        costType.status,
      ])
    : null;
};

/** Hạng mục con bước 2, QT-93 h: the code of a used sub item never changes. */
export const findSubItemCodeLock = (
  current: Pick<ISubItemFacts, 'code' | 'isUsed'>,
  sentCode: string,
): IProjectConflict | null =>
  current.isUsed && sentCode !== current.code
    ? conflict(EApiErrorCode.ProjectSubItemCodeLocked)
    : null;

/** FIN-01 mục 6 dòng 12: someone else has moved the sub item already. */
export const subItemStatusChanged = ({ name, status }: ISubItemFacts): IProjectConflict =>
  conflict(EApiErrorCode.ProjectSubItemStatusChanged, [name, status]);

/** Hạng mục con bước 3. */
export const findSubItemDeactivateConflict = (subItem: ISubItemFacts): IProjectConflict | null =>
  subItem.status === ECatalogStatus.Active ? null : subItemStatusChanged(subItem);

/** Hạng mục con bước 4: only under a project in progress (1c). */
export const findSubItemReactivateConflict = (
  subItem: ISubItemFacts,
  project: IProjectFacts,
): IProjectConflict | null => {
  if (subItem.status !== ECatalogStatus.Inactive) {
    return subItemStatusChanged(subItem);
  }
  return project.status === EProjectStatus.InProgress
    ? null
    : conflict(EApiErrorCode.ProjectClosed, [project.code]);
};

/** Hạng mục con bước 3, QT-02: a used sub item is stopped, not deleted. */
export const findSubItemDeleteConflict = (subItem: ISubItemFacts): IProjectConflict | null =>
  subItem.isUsed ? conflict(EApiErrorCode.ProjectSubItemInUse) : null;
