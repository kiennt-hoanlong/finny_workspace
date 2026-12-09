import { IPartnerGroup } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IPartnerGroup` before it is written as JSON, where the dates become strings. */
export interface IPartnerGroupView extends Omit<IPartnerGroup, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

/** The columns a group view is built from, and the number of its members. */
export const PARTNER_GROUP_VIEW_SELECT = {
  id: true,
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { members: true } },
} as const satisfies Prisma.PartnerGroupSelect;

type TPartnerGroupRow = Prisma.PartnerGroupGetPayload<{
  select: typeof PARTNER_GROUP_VIEW_SELECT;
}>;

export const toPartnerGroupView = ({ _count, ...group }: TPartnerGroupRow): IPartnerGroupView => ({
  ...group,
  partnerCount: _count.members,
});
