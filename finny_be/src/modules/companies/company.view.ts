import {
  COMPANY_CURRENCY,
  EAccountingRegime,
  ICompanyActions,
  ICompanyDetail,
  ICompanyListItem,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { formatOwnershipRatio } from '../../common/rules/ownership-ratio';
import { countDualRoleHolders, IRoleHolding } from './company.rules';

export const CODED_REF_SELECT = { id: true, code: true, name: true } as const;
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** A role held at a company, as the dual role rules read it (QT-36a b). */
export const ROLE_HOLDING_SELECT = {
  userId: true,
  role: true,
  user: { select: { name: true } },
} as const satisfies Prisma.UserCompanyRoleSelect;

type TRoleHoldingRow = Prisma.UserCompanyRoleGetPayload<{ select: typeof ROLE_HOLDING_SELECT }>;

export const toRoleHolding = ({ userId, role, user }: TRoleHoldingRow): IRoleHolding => ({
  userId,
  role,
  name: user.name,
});

export const COMPANY_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  taxCode: true,
  parentCompany: { select: CODED_REF_SELECT },
  ownershipRatio: true,
  allowDualRoles: true,
  status: true,
  _count: { select: { dualRoleEvidences: true } },
} as const satisfies Prisma.CompanySelect;

type TCompanyListRow = Prisma.CompanyGetPayload<{ select: typeof COMPANY_LIST_SELECT }>;

/** `holdings`: the roles held at this company, read only when it allows dual roles. */
export const toCompanyListItem = (
  { parentCompany, ownershipRatio, allowDualRoles, _count, ...company }: TCompanyListRow,
  holdings: readonly IRoleHolding[],
): ICompanyListItem => ({
  ...company,
  parent: parentCompany,
  ownershipRatio: formatOwnershipRatio(ownershipRatio),
  isDualRoleAllowed: allowDualRoles,
  dualRoleHolderCount: countDualRoleHolders(allowDualRoles, holdings),
  isEvidenceMissing: allowDualRoles && _count.dualRoleEvidences === 0,
});

export const COMPANY_DETAIL_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  taxCode: true,
  address: true,
  parentCompanyId: true,
  parentCompany: { select: CODED_REF_SELECT },
  ownershipRatio: true,
  chiefAccountant: PERSON_SELECT,
  legalRep: PERSON_SELECT,
  allowDualRoles: true,
  status: true,
  updatedAt: true,
  userRoles: { select: ROLE_HOLDING_SELECT },
  dualRoleEvidences: {
    orderBy: [{ uploadedAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      fileName: true,
      sizeBytes: true,
      uploadedAt: true,
      uploadedBy: { select: { name: true } },
    },
  },
} as const satisfies Prisma.CompanySelect;

export type TCompanyDetailRow = Prisma.CompanyGetPayload<{ select: typeof COMPANY_DETAIL_SELECT }>;

/**
 * The currency and the regime are the same for every company (QT-13, QT-14) and no route
 * changes them, so they are answered as such.
 */
export const toCompanyDetail = (
  {
    parentCompanyId,
    parentCompany,
    ownershipRatio,
    chiefAccountant,
    legalRep,
    allowDualRoles,
    userRoles,
    dualRoleEvidences,
    updatedAt,
    ...company
  }: TCompanyDetailRow,
  actions: ICompanyActions,
): ICompanyDetail => ({
  ...company,
  isRoot: parentCompanyId === null,
  parent: parentCompany,
  ownershipRatio: formatOwnershipRatio(ownershipRatio),
  currency: COMPANY_CURRENCY,
  accountingRegime: EAccountingRegime.Circular99,
  chiefAccountant,
  legalRepresentative: legalRep,
  isDualRoleAllowed: allowDualRoles,
  dualRoleHolderCount: countDualRoleHolders(allowDualRoles, userRoles.map(toRoleHolding)),
  evidences: dualRoleEvidences.map(({ uploadedAt, uploadedBy, ...evidence }, index) => ({
    ...evidence,
    uploadedAt: uploadedAt.toISOString(),
    uploadedByName: uploadedBy.name,
    isCurrent: index === 0,
  })),
  updatedAt: updatedAt.toISOString(),
  actions,
});
