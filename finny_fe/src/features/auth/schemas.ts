import {
  ELarkLoginHint,
  ELarkOpenOutcome,
  ELoginNotice,
  EUserRole,
  LARK_TICKET_MAX_LENGTH,
  LOGIN_PASSWORD_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import type {
  IChangePasswordInput,
  ILarkApp,
  ILarkOpenRequest,
  ILoginNotice,
  ISessionAccess,
  IWorkingCompany,
} from '@finny/shared';

import type { ILoginResponse, TAuthUser } from './types';

/**
 * Only "filled in" is checked, here and on this app's server: a malformed email is answered by
 * the backend exactly like a wrong password, so nothing tells an attacker which one it was.
 */
export const loginSchema = z.object({
  email: z.string().trim().min(1, { error: 'auth.emailRequired' }),
  password: z.string().min(1, { error: 'auth.passwordRequired' }),
  /** FIN-04: given to a page opened inside Lark, and sent back with the login made there. */
  larkTicket: z.string().max(LARK_TICKET_MAX_LENGTH).optional(),
});

export type TLoginInput = z.infer<typeof loginSchema>;

export const workingCompanySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  shortName: z.string().nullable(),
  isActive: z.boolean(),
}) satisfies z.ZodType<IWorkingCompany>;

export const workingCompaniesSchema = z.array(workingCompanySchema);

export const confirmPasswordSchema = z.object({
  password: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
});

export type TConfirmPasswordInput = z.infer<typeof confirmPasswordSchema>;

/**
 * What this app's server passes on to the backend. Only "filled in" is checked there: the
 * backend judges the passwords, and the browser form below has already said why one is refused.
 */
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(LOGIN_PASSWORD_MAX_LENGTH),
  newPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
}) satisfies z.ZodType<IChangePasswordInput>;

/** In the order of the form. */
export const PASSWORD_FIELDS = ['currentPassword', 'newPassword', 'confirmPassword'] as const;

export type TPasswordField = (typeof PASSWORD_FIELDS)[number];

/** The policy of the backend (`@StrongPassword`): the length, a letter and a digit. */
const isStrongPassword = (password: string): boolean =>
  password.length >= PASSWORD_MIN_LENGTH &&
  password.length <= PASSWORD_MAX_LENGTH &&
  /[A-Za-z]/.test(password) &&
  /\d/.test(password);

/**
 * The change-password form (FIN-01 UC 4.2). The messages are i18n keys of the `common`
 * namespace. Every wrong field has its own message at once (NFR 8): an empty one says so (2e),
 * and two fields are compared once both are filled in. Spaces are not empty (NFR 22 f).
 */
export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string(),
    newPassword: z.string(),
    confirmPassword: z.string(),
  })
  .superRefine((values, context) => {
    const report = (path: TPasswordField, message: string): void => {
      context.addIssue({ code: 'custom', path: [path], message });
    };
    const { currentPassword, newPassword, confirmPassword } = values;
    PASSWORD_FIELDS.filter((field) => values[field] === '').forEach((field) =>
      report(field, 'auth.changePassword.missing'),
    );
    if (newPassword === '') return;
    if (!isStrongPassword(newPassword)) {
      report('newPassword', 'auth.changePassword.policy');
    } else if (newPassword === currentPassword) {
      report('newPassword', 'auth.changePassword.sameAsCurrent');
    }
    if (confirmPassword !== '' && confirmPassword !== newPassword) {
      report('confirmPassword', 'auth.changePassword.mismatch');
    }
  });

export type TChangePasswordFormInput = z.infer<typeof changePasswordFormSchema>;

/** Backend responses are external data: parse them, keep only the fields we use. */
export const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(EUserRole),
  activeCompany: workingCompanySchema.nullable(),
  mustChangePassword: z.boolean(),
  permissions: z.array(z.string()),
  // A backend from before the field sends none: what needs a right at Hoàn Long is then read only.
  rootPermissions: z.array(z.string()).default([]),
  // Likewise: the pages then give the common refusal.
  isAdministrator: z.boolean().default(false),
  // Likewise: the list of users then asks for the View cell of everyone.
  isActiveDirector: z.boolean().default(false),
  // Likewise: without it the session runs as it did before the field.
  hasResigned: z.boolean().default(false),
}) satisfies z.ZodType<TAuthUser>;

export const sessionAccessSchema = z.object({
  activeCompanyId: z.string().nullable(),
  permissions: z.array(z.string()),
  rootPermissions: z.array(z.string()),
  isAdministrator: z.boolean(),
  isActiveDirector: z.boolean(),
}) satisfies z.ZodType<ISessionAccess>;

export const loginNoticeSchema = z.object({
  code: z.enum(ELoginNotice),
  defaultCompanyName: z.string().nullable(),
}) satisfies z.ZodType<ILoginNotice>;

export const loginResponseSchema = z.object({
  user: authUserSchema,
  notice: loginNoticeSchema.nullable(),
}) satisfies z.ZodType<ILoginResponse>;

export const larkAppSchema = z.object({
  appId: z.string().nullable(),
}) satisfies z.ZodType<ILarkApp>;

/** What a page opened inside Lark sends: the one-time code Lark gave it, when it gave one. */
export const larkOpenInputSchema = z.object({
  code: z.string().min(1).max(2000).optional(),
}) satisfies z.ZodType<ILarkOpenRequest>;

/**
 * What the page is told when it opened inside Lark (FIN-04 UC-04): the session it holds goes on,
 * it was signed in without a password, or the login screen is to be shown, with the line that
 * goes under "Đăng nhập" and the ticket to send with the login.
 */
export const larkOpenResponseSchema = z.discriminatedUnion('outcome', [
  z.object({ outcome: z.literal(ELarkOpenOutcome.Continued) }),
  z.object({
    outcome: z.literal(ELarkOpenOutcome.SignedIn),
    user: authUserSchema,
    notice: loginNoticeSchema.nullable(),
  }),
  z.object({
    outcome: z.literal(ELarkOpenOutcome.PasswordNeeded),
    hint: z.enum(ELarkLoginHint),
    ticket: z.string().nullable(),
  }),
]);

export type TLarkOpenResponse = z.infer<typeof larkOpenResponseSchema>;

/** The router navigation state of the page a login opens. */
export const loginLandingStateSchema = z.object({ loginNotice: loginNoticeSchema });

/**
 * The router navigation state of the login page after a session ended (FIN-01 UC 4.1, 6a): the
 * email to fill in again. In the state, not the address, since an email is personal data.
 */
export const loginReturnStateSchema = z.object({ email: z.string() });
