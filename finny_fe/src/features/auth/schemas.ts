import { ELoginNotice, EUserRole, LOGIN_PASSWORD_MAX_LENGTH } from '@finny/shared';
import { z } from 'zod';

import type { ILoginNotice, IWorkingCompany } from '@finny/shared';

import type { ILoginResponse, TAuthUser } from './types';

/**
 * Only "filled in" is checked, here and on this app's server: a malformed email is answered by
 * the backend exactly like a wrong password, so nothing tells an attacker which one it was.
 */
export const loginSchema = z.object({
  email: z.string().trim().min(1, { error: 'auth.emailRequired' }),
  password: z.string().min(1, { error: 'auth.passwordRequired' }),
});

export type TLoginInput = z.infer<typeof loginSchema>;

export const workingCompanySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  isActive: z.boolean(),
}) satisfies z.ZodType<IWorkingCompany>;

export const workingCompaniesSchema = z.array(workingCompanySchema);

export const confirmPasswordSchema = z.object({
  password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
});

export type TConfirmPasswordInput = z.infer<typeof confirmPasswordSchema>;

/** Backend responses are external data: parse them, keep only the fields we use. */
export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(EUserRole),
  activeCompany: workingCompanySchema.nullable(),
  mustChangePassword: z.boolean(),
  permissions: z.array(z.string()),
  // A backend from before the field sends none: the pages then give the common refusal.
  isAdministrator: z.boolean().default(false),
}) satisfies z.ZodType<TAuthUser>;

export const loginNoticeSchema = z.object({
  code: z.enum(ELoginNotice),
  defaultCompanyName: z.string().nullable(),
}) satisfies z.ZodType<ILoginNotice>;

export const loginResponseSchema = z.object({
  user: authUserSchema,
  notice: loginNoticeSchema.nullable(),
}) satisfies z.ZodType<ILoginResponse>;

/** The router navigation state of the page a login opens. */
export const loginLandingStateSchema = z.object({ loginNotice: loginNoticeSchema });
