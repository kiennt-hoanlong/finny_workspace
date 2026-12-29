import { ELarkLoginHint, ELarkOpenOutcome } from '@finny/shared';
import { z } from 'zod';

import { authUserSchema, loginNoticeSchema } from '@/features/auth/schemas';

import type { ITokenPair } from '@finny/shared';

/** What the backend answers on refresh. Tokens never leave this server, so the schema lives here. */
export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<ITokenPair>;

/** What the backend answers on login: the token pair, the user and why the company differs. */
export const backendLoginSchema = tokenPairSchema.extend({
  user: authUserSchema,
  notice: loginNoticeSchema.nullable(),
});

/** What the backend answers when a page opened inside Lark (FIN-04 UC-04). */
export const backendLarkOpenSchema = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal(ELarkOpenOutcome.Continued) }),
  z.object({ outcome: z.literal(ELarkOpenOutcome.SignedIn), login: backendLoginSchema }),
  z.object({
    outcome: z.literal(ELarkOpenOutcome.PasswordNeeded),
    hint: z.enum(ELarkLoginHint),
    ticket: z.string().nullable(),
    hasEndedSession: z.boolean(),
  }),
]);
