import { EUserRole, ITokenPair, IUser } from '@finny/shared';
import { z } from 'zod';

/**
 * What the suite reads from responses, checked at run time against the contract in @finny/shared:
 * a field renamed on one side only fails here, not in the frontend.
 */
export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
}) satisfies z.ZodType<ITokenPair>;

export const userSchema = z.strictObject({
  id: z.uuid(),
  email: z.email(),
  name: z.string(),
  role: z.enum([EUserRole.User, EUserRole.Admin]),
  emailVerifiedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IUser>;

export const authResultSchema = tokenPairSchema.extend({ user: userSchema });
