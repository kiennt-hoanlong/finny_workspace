import {
  ECompanyRole,
  EPayrollRequestKind,
  ESessionDevice,
  PHONE_MAX_LENGTH,
  PHONE_PATTERN,
} from '@finny/shared';
import { z } from 'zod';

import { workingCompanySchema } from '@/features/auth';
import { codedRefSchema } from '@/lib';

import type {
  IMyProfile,
  IProfileEmployment,
  IProfilePersonalData,
  IProfileRole,
  IProfileSession,
} from '@finny/shared';

const profileEmploymentSchema = z.object({
  companyId: z.string(),
  companyName: z.string(),
  departmentName: z.string(),
  jobTitle: z.string().nullable(),
  headOf: z.array(z.string()),
  resignationDate: z.string().nullable(),
}) satisfies z.ZodType<IProfileEmployment>;

/** The owner's personal data at one company, masked (QT-21 j). */
const profilePersonalDataSchema = z.object({
  employeeId: z.string(),
  employeeCode: z.string(),
  companyId: z.string(),
  companyName: z.string(),
  isCompanyActive: z.boolean(),
  payrollAccount: z
    .object({ bank: codedRefSchema, accountNo: z.string(), holder: z.string() })
    .nullable(),
  citizenId: z.string().nullable(),
  personalTaxCode: z.string().nullable(),
  socialInsuranceNo: z.string().nullable(),
  pendingRequest: z
    .object({
      id: z.string(),
      kind: z.enum(EPayrollRequestKind),
      submittedAt: z.string(),
      canWithdraw: z.boolean(),
    })
    .nullable(),
  lastRejectedRequest: z.object({ submittedAt: z.string(), reason: z.string() }).nullable(),
  canSubmitPayrollRequest: z.boolean(),
}) satisfies z.ZodType<IProfilePersonalData>;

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
  personalData: z.array(profilePersonalDataSchema),
  roles: z.array(profileRoleSchema),
  custodianOf: z.array(
    z.object({ companyId: z.string(), companyName: z.string(), label: z.string() }),
  ),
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

/** The router navigation state that opens the profile with the change of password over it. */
export const passwordChangeStateSchema = z.object({ isChangingPassword: z.literal(true) });

export type TPasswordChangeState = z.infer<typeof passwordChangeStateSchema>;
