import {
  COMPANY_CURRENCY,
  EAccountingRegime,
  ICompanyActions,
  ICompanyDetail,
  ICompanyListItem,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { formatOwnershipRatio } from '../../common/rules/ownership-ratio';

export const CODED_REF_SELECT = { id: true, code: true, name: true } as const;
const PERSON_SELECT = { select: { id: true, name: true } } as const;

export const COMPANY_LIST_SELECT = {
  id: true,
  code: true,
  name: true,
  taxCode: true,
  parentCompany: { select: CODED_REF_SELECT },
  ownershipRatio: true,
  allowDualRoles: true,
  status: true,
} as const satisfies Prisma.CompanySelect;

type TCompanyListRow = Prisma.CompanyGetPayload<{ select: typeof COMPANY_LIST_SELECT }>;

export const toCompanyListItem = ({
  parentCompany,
  ownershipRatio,
  allowDualRoles,
  ...company
}: TCompanyListRow): ICompanyListItem => ({
  ...company,
  parent: parentCompany,
  ownershipRatio: formatOwnershipRatio(ownershipRatio),
  isDualRoleAllowed: allowDualRoles,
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
  evidences: dualRoleEvidences.map(({ uploadedAt, uploadedBy, ...evidence }, index) => ({
    ...evidence,
    uploadedAt: uploadedAt.toISOString(),
    uploadedByName: uploadedBy.name,
    isCurrent: index === 0,
  })),
  updatedAt: updatedAt.toISOString(),
  actions,
});
