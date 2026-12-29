import { EMisaEntryAction } from '@finny/shared';
import { z } from 'zod';

import { journalEntryDetailSchema, journalEntrySchema } from '@/features/journal';
import { misaStandingSchema } from '@/features/journal-book';
import { userRefSchema } from '@/lib';

import type {
  IMisaClosingResult,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryTaken,
  IMisaOpenEntry,
} from '@finny/shared';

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

/** The entries of a period that are not closed (UC 4.19 bước 2). */
export const misaOpenEntriesSchema = z.array(
  z.object({
    id: z.string(),
    entryNumber: z.string(),
    postingDate: z.iso.date(),
    description: z.string(),
    totalAmount: z.number(),
    standing: misaStandingSchema,
    version: z.number(),
    originalChanges: z.number(),
  }),
) satisfies z.ZodType<IMisaOpenEntry[]>;

export const misaClosingResultSchema = z.object({
  periodId: z.string(),
  closedCount: z.number(),
  leftOpenCount: z.number(),
}) satisfies z.ZodType<IMisaClosingResult>;
