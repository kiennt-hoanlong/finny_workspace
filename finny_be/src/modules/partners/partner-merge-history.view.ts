import {
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  IPartnerMerge,
  IPartnerMergeSnapshot,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { IPartnerBankAccountView, toAccountView } from './partner-bank-account.view';
import {
  MERGE_SUGGESTION_SUMMARY_SELECT,
  TMergeSideRow,
  toMergeSuggestionSummaryView,
} from './partner-merge-suggestion.view';
import { IPartnerView, toPartnerView } from './partner.view';

/** The views below before they are written as JSON, where the dates become strings. */
export interface IPartnerMergeView extends Omit<IPartnerMerge, 'mergedAt'> {
  mergedAt: Date;
}

export interface IPartnerMergeSnapshotView extends Omit<
  IPartnerMergeSnapshot,
  'partner' | 'bankAccounts'
> {
  partner: IPartnerView;
  bankAccounts: IPartnerBankAccountView[];
}

export const PARTNER_MERGE_SELECT = {
  ...MERGE_SUGGESTION_SUMMARY_SELECT,
  decidedBy: { select: { id: true, name: true } },
  decidedAt: true,
  keptPartnerId: true,
  verificationNote: true,
  movedVoucherCount: true,
} as const satisfies Prisma.PartnerMergeSuggestionSelect;

type TPartnerMergeRow = Prisma.PartnerMergeSuggestionGetPayload<{
  select: typeof PARTNER_MERGE_SELECT;
}>;

/** A confirmed suggestion read as a merge. The database keeps what each of these columns holds then. */
export const toPartnerMergeView = (row: TPartnerMergeRow): IPartnerMergeView => {
  const { first, second, signals, sharesInternalCompany, origin } =
    toMergeSuggestionSummaryView(row);
  if (row.decidedAt === null || row.movedVoucherCount === null) {
    throw new Error(`The merge ${row.id} is not whole`);
  }
  const [kept, merged] = first.id === row.keptPartnerId ? [first, second] : [second, first];
  const toRef = ({ id, code, name }: typeof kept) => ({ id, code, name });
  return {
    id: row.id,
    mergedAt: row.decidedAt,
    merged: toRef(merged),
    kept: toRef(kept),
    signals,
    sharesInternalCompany,
    origin,
    confirmedBy: row.decidedBy,
    verificationNote: row.verificationNote,
    movedVoucherCount: row.movedVoucherCount,
  };
};

const codedRefSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

/**
 * The partner merged as the merge kept it: what `MERGE_SIDE_SELECT` read that day, its dates as text.
 * A column added to it since is given a default here, as the merges before do not hold it: the first
 * ones lack `isForeign`, the ID numbers and the bank typed in at "Ngân hàng nước ngoài".
 */
const mergedPartnerSnapshotSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  aliases: z.array(z.object({ name: z.string() })),
  kind: z.enum(EPartnerKind),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  isForeign: z.boolean().default(false),
  taxCode: z.string().nullable(),
  identityNo: z.string().nullable().default(null),
  otherIdentityNos: z.array(z.string()).default([]),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  contactName: z.string().nullable(),
  receivableCreditDays: z.number().nullable(),
  payableCreditDays: z.number().nullable(),
  note: z.string().nullable(),
  status: z.enum(EPartnerStatus),
  source: z.enum(EPartnerSource),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(z.object({ group: codedRefSchema })),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  bankAccounts: z.array(
    z.object({
      id: z.string(),
      bank: codedRefSchema.extend({ shortName: z.string(), swiftCode: z.string().nullable() }),
      foreignBankName: z.string().nullable().default(null),
      foreignSwiftCode: z.string().nullable().default(null),
      accountNo: z.string(),
      accountHolder: z.string().nullable(),
      branch: z.string().nullable(),
      isDefault: z.boolean(),
      isActive: z.boolean(),
      createdAt: z.coerce.date(),
      updatedAt: z.coerce.date(),
    }),
  ),
}) satisfies z.ZodType<TMergeSideRow>;

/** Masked as the page of the partner is: the snapshot holds the numbers in full. */
export const readMergedPartner = (
  snapshot: Prisma.JsonValue,
): Pick<IPartnerMergeSnapshotView, 'partner' | 'bankAccounts'> => {
  const { bankAccounts, ...partner } = mergedPartnerSnapshotSchema.parse(snapshot);
  return {
    partner: toPartnerView(partner),
    bankAccounts: bankAccounts.map((account) => toAccountView(partner.kind, account)),
  };
};
