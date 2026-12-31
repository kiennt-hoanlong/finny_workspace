import { ELarkLinkSource } from '@finny/shared';
import { z } from 'zod';

export const larkLinkSchema = z.strictObject({
  displayName: z.string(),
  email: z.string().nullable(),
  openId: z.string(),
  source: z.enum(ELarkLinkSource),
  canSignIn: z.boolean(),
});

export const larkLinkStatusSchema = z.strictObject({
  isLarkConnected: z.boolean(),
  link: larkLinkSchema.nullable(),
  linkedSinceLastLogin: z
    .strictObject({ displayName: z.string(), at: z.iso.datetime() })
    .nullable(),
});

export const larkLinkStartSchema = z.strictObject({ authorizeUrl: z.url() });

export const larkLinkCandidateSchema = z.strictObject({
  token: z.string().min(1),
  displayName: z.string(),
  email: z.string().nullable(),
  openId: z.string(),
  replacesDisplayName: z.string().nullable(),
});

export const larkUnlinkResultSchema = z.strictObject({
  hasLoggedOutPhones: z.boolean().nullable(),
});
