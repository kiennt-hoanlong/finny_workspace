import { EPartnerKind, EPartnerStatus } from '@finny/shared';
import { z } from 'zod';

import { paginatedSchema } from '@/lib';

import type { ICodedRef, IPartner, IPartnerDuplicateGroup, IPartnerGroup } from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
const codedRefSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
}) satisfies z.ZodType<ICodedRef>;

export const partnerSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(EPartnerKind),
  isCustomer: z.boolean(),
  isSupplier: z.boolean(),
  taxCode: z.string().nullable(),
  address: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  note: z.string().nullable(),
  status: z.enum(EPartnerStatus),
  internalCompany: codedRefSchema.nullable(),
  mergedInto: codedRefSchema.nullable(),
  groups: z.array(codedRefSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartner>;

export const partnerPageSchema = paginatedSchema(partnerSchema);

export const partnerDuplicateGroupSchema = z.object({
  taxCode: z.string(),
  partners: z.array(partnerSchema),
}) satisfies z.ZodType<IPartnerDuplicateGroup>;

export const partnerDuplicatePageSchema = paginatedSchema(partnerDuplicateGroupSchema);

export const partnerGroupSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
  partnerCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IPartnerGroup>;

export const partnerGroupPageSchema = paginatedSchema(partnerGroupSchema);
