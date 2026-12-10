import { IPartner, IPartnerDuplicateGroup } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IPartner` before it is written as JSON, where the dates become strings. */
export interface IPartnerView extends Omit<IPartner, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

export interface IPartnerDuplicateGroupView extends Omit<IPartnerDuplicateGroup, 'partners'> {
  partners: IPartnerView[];
}

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

/** The columns a partner view is built from: never the whole row. */
export const PARTNER_VIEW_SELECT = {
  id: true,
  code: true,
  name: true,
  kind: true,
  isCustomer: true,
  isSupplier: true,
  taxCode: true,
  address: true,
  phone: true,
  email: true,
  note: true,
  status: true,
  internalCompany: { select: CODED_REF_SELECT },
  mergedInto: { select: CODED_REF_SELECT },
  groups: {
    select: { group: { select: CODED_REF_SELECT } },
    orderBy: { group: { code: 'asc' } },
  },
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.PartnerSelect;

type TPartnerRow = Prisma.PartnerGetPayload<{ select: typeof PARTNER_VIEW_SELECT }>;

/** The memberships flattened to the groups themselves. */
export const toPartnerView = ({ groups, ...partner }: TPartnerRow): IPartnerView => ({
  ...partner,
  groups: groups.map(({ group }) => group),
});
