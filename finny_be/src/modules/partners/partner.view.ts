import { IPartner } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IPartner` before it is written as JSON, where the dates become strings. */
export interface IPartnerView extends Omit<IPartner, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

/** The columns a partner view is built from: never the whole row. */
export const PARTNER_VIEW_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  aliases: { select: { name: true }, orderBy: { nameKey: 'asc' } },
  kind: true,
  isCustomer: true,
  isSupplier: true,
  isForeign: true,
  taxCode: true,
  identityNo: true,
  address: true,
  phone: true,
  email: true,
  contactName: true,
  receivableCreditDays: true,
  payableCreditDays: true,
  note: true,
  status: true,
  source: true,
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

/** The aliases flattened to their names, the memberships to the groups themselves. */
export const toPartnerView = ({ aliases, groups, ...partner }: TPartnerRow): IPartnerView => ({
  ...partner,
  aliases: aliases.map(({ name }) => name),
  groups: groups.map(({ group }) => group),
});
