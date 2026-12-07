import { z } from 'zod';

import { authUserSchema } from '@/features/auth/schemas';

import type { ITokenPair } from '@finny/shared';

/** What the backend answers on refresh. Tokens never leave this server, so the schema lives here. */
export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<ITokenPair>;

/** What the backend answers on login: the token pair and the user. */
export const backendLoginSchema = tokenPairSchema.extend({ user: authUserSchema });
