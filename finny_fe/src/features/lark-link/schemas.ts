import { ELarkLinkSource } from '@finny/shared';
import { z } from 'zod';

import type {
  ILarkLink,
  ILarkLinkCandidate,
  ILarkLinkStart,
  ILarkLinkStatus,
  ILarkUnlinkResult,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const larkLinkSchema = z.object({
  displayName: z.string(),
  email: z.string().nullable(),
  openId: z.string(),
  source: z.enum(ELarkLinkSource),
  canSignIn: z.boolean(),
}) satisfies z.ZodType<ILarkLink>;

export const larkLinkStatusSchema = z.object({
  isLarkConnected: z.boolean(),
  link: larkLinkSchema.nullable(),
  linkedSinceLastLogin: z.object({ displayName: z.string(), at: z.string() }).nullable(),
}) satisfies z.ZodType<ILarkLinkStatus>;

export const larkLinkStartSchema = z.object({
  authorizeUrl: z.url(),
}) satisfies z.ZodType<ILarkLinkStart>;

export const larkLinkCandidateSchema = z.object({
  token: z.string(),
  displayName: z.string(),
  email: z.string().nullable(),
  openId: z.string(),
  replacesDisplayName: z.string().nullable(),
}) satisfies z.ZodType<ILarkLinkCandidate>;

export const larkUnlinkResultSchema = z.object({
  hasLoggedOutPhones: z.boolean().nullable(),
}) satisfies z.ZodType<ILarkUnlinkResult>;
