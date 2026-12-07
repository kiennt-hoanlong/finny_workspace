import { z } from 'zod';

export const MIN_PASSWORD_LENGTH = 8;

export const loginSchema = z.object({
  email: z.email({ error: 'validation.email' }),
  password: z.string().min(MIN_PASSWORD_LENGTH, { error: 'validation.min' }),
});

export type TLoginInput = z.infer<typeof loginSchema>;

/** Backend responses are external data: parse them, keep only the fields we use. */
export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
});

export const tokenPairSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});

export const backendLoginSchema = tokenPairSchema.extend({ user: authUserSchema });
