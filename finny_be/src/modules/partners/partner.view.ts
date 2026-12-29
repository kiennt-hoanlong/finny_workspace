import {
  EPartnerKind,
  IPartner,
  IPartnerListItem,
  IPartnerSaveMergeSuggestion,
  IPartnerWithSavedAlias,
  maskPartnerNumber,
} from '@finny/shared';
import { Prisma } from '@prisma/client';

/** `IPartner` before it is written as JSON, where the dates become strings. */
export interface IPartnerView extends Omit<IPartner, 'createdAt' | 'updatedAt'> {
  createdAt: Date;
  updatedAt: Date;
}

/** `IPartnerListItem` before it is written as JSON. */
export interface IPartnerListItemView extends IPartnerView {
  searchMatches: IPartnerListItem['searchMatches'];
}

/** `ISavedPartner` before it is written as JSON. */
export interface ISavedPartnerView extends IPartnerView {
  createdMergeSuggestions: IPartnerSaveMergeSuggestion[];
}

/** `IPartnerWithSavedAlias` before it is written as JSON. */
export interface IPartnerWithSavedAliasView extends IPartnerView {
  savedAlias: IPartnerWithSavedAlias['savedAlias'];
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
  otherIdentityNos: true,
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

/**
 * QT-34 a: a number of a person's partner shows its last 4 digits, wherever the partner is shown;
 * "Hiện" reads it in full. An organization's numbers show as they are.
 */
export const maskPersonNumber = (kind: EPartnerKind, value: string): string =>
  kind === EPartnerKind.Individual ? maskPartnerNumber(value) : value;

/** The aliases flattened to their names, the memberships to the groups themselves. */
export const toPartnerView = ({ aliases, groups, ...partner }: TPartnerRow): IPartnerView => ({
  ...partner,
  taxCode: partner.taxCode === null ? null : maskPersonNumber(partner.kind, partner.taxCode),
  // Of a person even once the partner is an organization, which keeps those a merge brought it.
  identityNo: partner.identityNo === null ? null : maskPartnerNumber(partner.identityNo),
  otherIdentityNos: partner.otherIdentityNos.map(maskPartnerNumber),
  aliases: aliases.map(({ name }) => name),
  groups: groups.map(({ group }) => group),
});
