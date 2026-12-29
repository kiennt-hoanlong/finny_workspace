import {
  COMPANY_ADDRESS_MAX_LENGTH,
  COMPANY_CODE_PATTERN,
  COMPANY_TAX_CODE_PATTERN,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  ECompanyStatus,
  EPermissionAction,
  hasPermission,
  IApiFieldError,
  ICompanyActions,
  isParentOwnershipRatio,
  isValidOwnershipRatio,
  IUpdateCompanyInput,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { toStoredOwnershipRatio } from '../../common/rules/ownership-ratio';

/** The fields of a company form the field rules read; `code` only when one is created. */
export interface ICompanyFields {
  code?: string | null;
  name: string | null | undefined;
  taxCode: string | null;
  address: string | null;
  /** The parent the company would have. */
  parentId: string | null;
  ownershipRatio: string | null;
  isRoot: boolean;
}

export type TCompanyFieldKey =
  'code' | 'name' | 'taxCode' | 'address' | 'parentId' | 'ownershipRatio';

const isBlank = (value: string | null | undefined): boolean => !value?.trim();

const checkCode = (code: string | null | undefined): IApiFieldError[] => {
  if (isBlank(code)) {
    return [fieldError('code', EApiErrorCode.FieldRequired)];
  }
  return code && COMPANY_CODE_PATTERN.test(code)
    ? []
    : [fieldError('code', EApiErrorCode.CompanyCodeInvalid)];
};

/** UC 4.6, 4c: written right and only with a parent, then enough to be one. */
const checkOwnershipRatio = (ratio: string, isAllowed: boolean): IApiFieldError[] => {
  if (!isValidOwnershipRatio(ratio) || !isAllowed) {
    return [fieldError('ownershipRatio', EApiErrorCode.OwnershipRatioInvalid)];
  }
  return isParentOwnershipRatio(ratio)
    ? []
    : [fieldError('ownershipRatio', EApiErrorCode.OwnershipRatioTooLow)];
};

/**
 * The rules of a company form that need no database (UC 4.6, 4a, 4c, 4d; QT-12 to QT-15), every
 * broken one listed. `isChecked` tells which fields to look at: every field when a company is
 * added, only those whose value changed when one is edited.
 */
export const checkCompanyFields = (
  { code, name, taxCode, address, parentId, ownershipRatio, isRoot }: ICompanyFields,
  isChecked: (key: TCompanyFieldKey) => boolean,
): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  if (isChecked('code')) {
    errors.push(...checkCode(code));
  }
  if (isChecked('name') && isBlank(name)) {
    errors.push(fieldError('name', EApiErrorCode.FieldRequired));
  }
  if (isChecked('taxCode') && taxCode !== null && !COMPANY_TAX_CODE_PATTERN.test(taxCode)) {
    errors.push(fieldError('taxCode', EApiErrorCode.CompanyTaxCodeInvalid));
  }
  if (isChecked('address') && (address?.length ?? 0) > COMPANY_ADDRESS_MAX_LENGTH) {
    errors.push(fieldError('address', EApiErrorCode.CompanyAddressTooLong));
  }
  if (isChecked('parentId') && isRoot && parentId !== null) {
    errors.push(fieldError('parentId', EApiErrorCode.CompanyRootHasNoParent));
  }
  if (isChecked('parentId') && !isRoot && parentId === null) {
    errors.push(fieldError('parentId', EApiErrorCode.CompanyParentRequired));
  }
  if (isChecked('ownershipRatio') && ownershipRatio !== null) {
    errors.push(...checkOwnershipRatio(ownershipRatio, !isRoot && parentId !== null));
  }
  return errors;
};

/** What an edit compares the form with: the company as stored. */
export interface ICompanyState {
  name: string;
  shortName: string | null;
  taxCode: string | null;
  address: string | null;
  parentCompanyId: string | null;
  ownershipRatio: Prisma.Decimal | null;
  chiefAccountantId: string | null;
  legalRepId: string | null;
  allowDualRoles: boolean;
}

/** The fields of the company itself: an evidence file is a record of its own. */
export type TCompanyEdit = Omit<IUpdateCompanyInput, 'updatedAt' | 'evidenceFileId'>;

export type TCompanyEditKey = keyof TCompanyEdit;

const isSameRatio = (stored: Prisma.Decimal | null, sent: string | null): boolean => {
  if (stored === null || sent === null) {
    return stored === sent;
  }
  return isValidOwnershipRatio(sent) && toStoredOwnershipRatio(sent).equals(stored);
};

/** The fields of an edit whose value differs from the company as stored, in the form's order. */
export const findChangedCompanyFields = (
  current: ICompanyState,
  edit: TCompanyEdit,
): Set<TCompanyEditKey> => {
  const differs: Record<TCompanyEditKey, boolean> = {
    name: edit.name !== current.name,
    shortName: edit.shortName !== current.shortName,
    taxCode: edit.taxCode !== current.taxCode,
    address: edit.address !== current.address,
    parentId: edit.parentId !== current.parentCompanyId,
    ownershipRatio: !isSameRatio(current.ownershipRatio, edit.ownershipRatio),
    chiefAccountantId: edit.chiefAccountantId !== current.chiefAccountantId,
    legalRepresentativeId: edit.legalRepresentativeId !== current.legalRepId,
    isDualRoleAllowed: edit.isDualRoleAllowed !== current.allowDualRoles,
  };
  return new Set((Object.keys(differs) as TCompanyEditKey[]).filter((key) => differs[key]));
};

export interface IRoleHolding {
  userId: string;
  name: string;
  role: ECompanyRole;
}

const ACCOUNTING_ROLES: ReadonlySet<ECompanyRole> = new Set([
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
]);
const ADMINISTRATOR_EXTRAS: ReadonlySet<ECompanyRole> = new Set([
  ECompanyRole.Manager,
  ECompanyRole.Requester,
]);

/**
 * Who holds, at one company, a pair of roles only allowed there with dual roles (QT-36a b): an
 * accountant or chief accountant who is also cashier, or an administrator who is also manager or
 * requester. Their names, in alphabetical order: what refusal S1c lists.
 */
export const findDualRoleHolders = (holdings: readonly IRoleHolding[]): string[] => {
  const byUser = new Map<string, { name: string; roles: Set<ECompanyRole> }>();
  holdings.forEach(({ userId, name, role }) => {
    const held = byUser.get(userId) ?? { name, roles: new Set<ECompanyRole>() };
    held.roles.add(role);
    byUser.set(userId, held);
  });
  const holdsPair = (roles: Set<ECompanyRole>): boolean => {
    const has = (set: ReadonlySet<ECompanyRole>): boolean =>
      [...set].some((role) => roles.has(role));
    return (
      (has(ACCOUNTING_ROLES) && roles.has(ECompanyRole.Cashier)) ||
      (roles.has(ECompanyRole.CompanyAdmin) && has(ADMINISTRATOR_EXTRAS))
    );
  };
  return [...byUser.values()]
    .filter(({ roles }) => holdsPair(roles))
    .map(({ name }) => name)
    .sort((a, b) => a.localeCompare(b, 'vi'));
};

/**
 * How many people hold such a pair at a company (list and detail): none counted when the company
 * does not allow dual roles.
 */
export const countDualRoleHolders = (
  isDualRoleAllowed: boolean,
  holdings: readonly IRoleHolding[],
): number => (isDualRoleAllowed ? findDualRoleHolders(holdings).length : 0);

/**
 * Whether the caller may use a cell of FIN-01 on the companies of the group (QT-32, UC 4.6 actors,
 * QT-16.2): the cell, with View, among `groupCells`, from an active working company.
 */
export const mayChangeCompanies = (
  groupCells: readonly string[],
  isWorkingCompanyActive: boolean,
  action: EPermissionAction,
): boolean => isWorkingCompanyActive && hasPermission(groupCells, EAuditModule.Fin01, action);

export interface ICompanyActionsInput {
  /**
   * The cells held at the root company, none unless the caller holds the administrator role there
   * and View of FIN-01 at the working company (QT-32).
   */
  groupCells: readonly string[];
  isWorkingCompanyActive: boolean;
  status: ECompanyStatus;
  isRoot: boolean;
  isDualRoleAllowed: boolean;
}

/**
 * The buttons of a company page (Bảng 3.8; UC 4.6, 2a, S1e, N1b; QT-16.2): editing and the
 * evidence follow the Update cell, deactivating and reactivating the Delete cell. The routes
 * check the same again; N1a, N1c, N3a and N3b are answered when the action is sent.
 */
export const computeCompanyActions = ({
  groupCells,
  isWorkingCompanyActive,
  status,
  isRoot,
  isDualRoleAllowed,
}: ICompanyActionsInput): ICompanyActions => {
  const may = (action: EPermissionAction): boolean =>
    mayChangeCompanies(groupCells, isWorkingCompanyActive, action);
  const isActive = status === ECompanyStatus.Active;
  return {
    canEdit: may(EPermissionAction.Update) && isActive,
    canUploadEvidence: may(EPermissionAction.Update) && isActive && isDualRoleAllowed,
    canDeactivate: may(EPermissionAction.Delete) && isActive && !isRoot,
    // The one write left while the working company is inactive (QT-16.2 a, QT-32 b).
    canReactivate: mayChangeCompanies(groupCells, true, EPermissionAction.Delete) && !isActive,
  };
};
