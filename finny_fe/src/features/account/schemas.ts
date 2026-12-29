import {
  ACCOUNT_CODE_MAX_LENGTH,
  ACCOUNT_CODE_PATTERN,
  ACCOUNT_NAME_MAX_LENGTH,
  EAccountBalanceLeft,
  EAccountCatalogue,
  EAccountDueDateSource,
  EAccountScope,
  EAccountTermSplit,
  EAccountType,
  EBalanceNature,
  ECatalogStatus,
  EManualControlLevel,
} from '@finny/shared';
import { z } from 'zod';

import { isUnlockingAccount } from './account-view';

import type {
  IAccountBalanceRefusal,
  IAccountCatalogueUse,
  IAccountExport,
  IAccountRaisePreview,
  IAccountView,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const accountSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  nameEn: z.string().nullable(),
  parentId: z.string().nullable(),
  level: z.number(),
  type: z.enum(EAccountType),
  balanceNature: z.enum(EBalanceNature).nullable(),
  tracksPartner: z.boolean(),
  tracksForeignCurrency: z.boolean(),
  requiresEmployee: z.boolean(),
  requiresDepartment: z.boolean(),
  requiresProject: z.boolean(),
  requiresExpenseItem: z.boolean(),
  requiresCashSource: z.boolean(),
  isForeignMonetaryItem: z.boolean(),
  postingLocked: z.boolean(),
  manualControlLevel: z.enum(EManualControlLevel),
  status: z.enum(ECatalogStatus),
  termSplit: z.enum(EAccountTermSplit),
  balanceBySubAccount: z.boolean(),
  dueDateSource: z.enum(EAccountDueDateSource).nullable(),
  isOwn: z.boolean(),
  isPostable: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IAccountView>;

export const accountListSchema = z.array(accountSchema);

export const accountExportSchema = z.object({
  companyName: z.string(),
  exportedAt: z.string(),
  exportedBy: z.string(),
  rows: accountListSchema,
}) satisfies z.ZodType<IAccountExport>;

export const accountRaisePreviewSchema = z.object({
  codes: z.array(z.string()),
  otherCompanyCount: z.number().int().nonnegative(),
}) satisfies z.ZodType<IAccountRaisePreview>;

/** The `details` of `ACCOUNT_HAS_BALANCE` (UC 4.2 1a). */
export const accountBalanceRefusalSchema = z.object({
  code: z.enum(EAccountBalanceLeft),
  accountId: z.string(),
  accountCode: z.string(),
  companyName: z.string().nullable(),
  left: z
    .object({
      amount: z.number(),
      partyName: z.string().nullable(),
      currency: z.object({ code: z.string(), decimals: z.number() }).nullable(),
    })
    .nullable(),
}) satisfies z.ZodType<IAccountBalanceRefusal>;

/** The `details` of `ACCOUNT_USED_BY_CATALOGUES` (UC 4.2 1c). */
export const accountCatalogueUsesSchema = z.array(
  z.object({
    code: z.enum(EAccountCatalogue),
    count: z.number().int().positive(),
    entries: z.array(z.object({ code: z.string(), name: z.string() })),
  }),
) satisfies z.ZodType<IAccountCatalogueUse[]>;

/**
 * The account form of Bảng 4.2, for "Thêm tài khoản con" and "Sửa" (the code, the scope, the
 * parent, the type and the balance are read-only on an edit). The messages are keys of the
 * `account` namespace: 4a and the limits of rows 3 to 5.
 */
export const accountFormSchema = z.object({
  scope: z.enum(EAccountScope),
  parentId: z.string().nullable(),
  code: z
    .string()
    .trim()
    .min(1, 'error.codeRequired')
    .max(ACCOUNT_CODE_MAX_LENGTH, 'error.codeTooLong')
    .regex(ACCOUNT_CODE_PATTERN, 'error.codeDigits'),
  name: z
    .string()
    .trim()
    .min(1, 'error.nameRequired')
    .max(ACCOUNT_NAME_MAX_LENGTH, 'error.nameTooLong'),
  nameEn: z.string().trim().max(ACCOUNT_NAME_MAX_LENGTH, 'error.nameEnTooLong'),
  type: z.enum(EAccountType),
  // A seeded account may have none yet: "Sửa" shows it read only, "Thêm" asks for one.
  balanceNature: z.union([z.enum(EBalanceNature), z.literal('')]),
  tracksPartner: z.boolean(),
  tracksForeignCurrency: z.boolean(),
  requiresEmployee: z.boolean(),
  requiresDepartment: z.boolean(),
  requiresProject: z.boolean(),
  requiresExpenseItem: z.boolean(),
  requiresCashSource: z.boolean(),
  isForeignMonetaryItem: z.boolean(),
  postingLocked: z.boolean(),
  /** Luồng sửa 3a: the ground for lifting the lock, empty until chosen. */
  unlockRegulationId: z.string().default(''),
  manualControlLevel: z.enum(EManualControlLevel),
});

/**
 * "Thêm tài khoản con": the balance is required (Bảng 4.2 row 9). A new account is never unlocked
 * on a regulation, so that field is dropped from what is sent.
 */
export const accountCreateFormSchema = accountFormSchema.omit({ unlockRegulationId: true }).extend({
  // A check of its own field, so it is told beside the others (FIN-01 mục 6 dòng 8).
  balanceNature: z
    .union([z.enum(EBalanceNature), z.literal('')])
    .pipe(z.enum(EBalanceNature, { error: 'error.balanceRequired' })),
});

/** "Sửa": lifting the posting lock needs its ground (luồng sửa 3a). */
export const makeAccountEditFormSchema = (account: Pick<IAccountView, 'postingLocked'>) =>
  accountFormSchema.superRefine((values, context) => {
    if (!isUnlockingAccount(account, values) || values.unlockRegulationId !== '') return;
    context.addIssue({
      code: 'custom',
      path: ['unlockRegulationId'],
      message: 'error.ACCOUNT_UNLOCK_REGULATION_REQUIRED',
    });
  });

export type TAccountFormValues = z.input<typeof accountFormSchema>;
/** What "Sửa" submits. */
export type TAccountFormInput = z.output<typeof accountFormSchema>;
/** What "Thêm tài khoản con" submits. */
export type TAccountCreateFormInput = z.output<typeof accountCreateFormSchema>;
