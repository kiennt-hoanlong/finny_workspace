import { EUserRole, PASSWORD_MIN_LENGTH } from '@finny/shared';
import { z } from 'zod';

import type { ILoginResponse, TAuthUser } from './types';

export const loginSchema = z.object({
  email: z.email({ error: 'validation.email' }),
  password: z.string().min(PASSWORD_MIN_LENGTH, { error: 'validation.min' }),
});

export type TLoginInput = z.infer<typeof loginSchema>;

/** Backend responses are external data: parse them, keep only the fields we use. */
export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(EUserRole),
}) satisfies z.ZodType<TAuthUser>;

export const loginResponseSchema = z.object({
  user: authUserSchema,
}) satisfies z.ZodType<ILoginResponse>;
