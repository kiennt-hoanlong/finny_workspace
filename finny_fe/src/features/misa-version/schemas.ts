import { EMisaEntryAction } from '@finny/shared';
import { z } from 'zod';

import { journalEntryDetailSchema, journalEntrySchema } from '@/features/journal';
import { misaStandingSchema } from '@/features/journal-book';
import { userRefSchema } from '@/lib';

import type { IMisaEntryDetail, IMisaEntryHistoryLine, IMisaEntryTaken } from '@finny/shared';

/** An entry of the books in their MISA version, and the original it is compared with. */
export const misaEntryDetailSchema = z.object({
  version: z.number(),
  originalChanges: z.number(),
  entry: journalEntryDetailSchema,
  standing: misaStandingSchema,
  original: journalEntrySchema.nullable(),
  allowedActions: z.array(z.enum(EMisaEntryAction)),
}) satisfies z.ZodType<IMisaEntryDetail>;

export const misaEntryTakenSchema = z.object({
  detail: misaEntryDetailSchema.nullable(),
}) satisfies z.ZodType<IMisaEntryTaken>;

export const misaEntryHistorySchema = z.array(
  z.object({
    id: z.string(),
    action: z.enum(EMisaEntryAction),
    actor: userRefSchema.nullable(),
    at: z.iso.datetime(),
  }),
) satisfies z.ZodType<IMisaEntryHistoryLine[]>;
