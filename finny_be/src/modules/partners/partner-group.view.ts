import { EPartnerStatus, IPartnerGroup } from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IPartnerGroup` before it is written as JSON, where the dates become strings. */
export interface IPartnerGroupView extends Omit<IPartnerGroup, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The partners that count as in a group. A merged one does not: the partner kept took its groups
 * over (QT-13.3 e), and nobody can take it out of one, so it would hold the group for ever.
 */
const COUNTED_MEMBERS = {
  partner: { status: { not: EPartnerStatus.Merged } },
} as const satisfies Prisma.PartnerGroupMemberWhereInput;

/** The columns a group view is built from, and how many partners are in it. */
export const PARTNER_GROUP_VIEW_SELECT = {
  id: true,
  code: true,
  name: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { members: { where: COUNTED_MEMBERS } } },
} as const satisfies Prisma.PartnerGroupSelect;

export type TPartnerGroupRow = Prisma.PartnerGroupGetPayload<{
  select: typeof PARTNER_GROUP_VIEW_SELECT;
}>;

export const toPartnerGroupView = ({ _count, ...group }: TPartnerGroupRow): IPartnerGroupView => ({
  ...group,
  partnerCount: _count.members,
});
