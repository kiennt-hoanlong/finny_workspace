import { ECompanyRole, ESessionDevice, PHONE_MAX_LENGTH, PHONE_PATTERN } from '@finny/shared';
import { z } from 'zod';

import { workingCompanySchema } from '@/features/auth';

import type { IMyProfile, IProfileEmployment, IProfileRole, IProfileSession } from '@finny/shared';

const profileEmploymentSchema = z.object({
  companyId: z.string(),
  companyName: z.string(),
  departmentName: z.string(),
  jobTitle: z.string().nullable(),
  headOf: z.array(z.string()),
  resignationDate: z.string().nullable(),
}) satisfies z.ZodType<IProfileEmployment>;

export const profileRoleSchema = z.object({
  companyId: z.string(),
  companyName: z.string(),
  role: z.enum(ECompanyRole),
  roleName: z.string(),
}) satisfies z.ZodType<IProfileRole>;

const profileSessionSchema = z.object({
  id: z.string(),
  device: z.enum(ESessionDevice),
  browser: z.string().nullable(),
  ip: z.string().nullable(),
  startedAt: z.string(),
  endsBy: z.string(),
  isCurrent: z.boolean(),
}) satisfies z.ZodType<IProfileSession>;

export const myProfileSchema = z.object({
  email: z.string(),
  name: z.string(),
  phone: z.string().nullable(),
  defaultCompanyId: z.string().nullable(),
  selectableCompanies: z.array(workingCompanySchema),
  previousLoginAt: z.string().nullable(),
  employments: z.array(profileEmploymentSchema),
  roles: z.array(profileRoleSchema),
  sessions: z.array(profileSessionSchema),
}) satisfies z.ZodType<IMyProfile>;

/**
 * The two editable fields of the profile. The message is an i18n key of the `profile` namespace
 * (FIN-01 UC 4.2, H3a). An empty default company is `''`: a select has no `null`.
 */
export const profileFormSchema = z.object({
  phone: z
    .string()
    .max(PHONE_MAX_LENGTH, { error: 'account.phoneInvalid' })
    .regex(PHONE_PATTERN, { error: 'account.phoneInvalid' }),
  defaultCompanyId: z.string(),
});

export type TProfileFormInput = z.infer<typeof profileFormSchema>;
