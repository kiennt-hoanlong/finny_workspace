import {
  CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH,
  CASH_SOURCE_BRANCH_MAX_LENGTH,
  CASH_SOURCE_CODE_MAX_LENGTH,
  CASH_SOURCE_CODE_PATTERN,
  CASH_SOURCE_NAME_MAX_LENGTH,
  CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH,
  EApprovalRequestKind,
  ECashSourceKind,
  ECashSourceStatus,
  ECashSourceWarning,
  findCashSourceKindIssues,
} from '@finny/shared';
import { z } from 'zod';

import { storedFileSchema } from '@/features/stored-file';

import type {
  ICashSource,
  ICashSourceCheck,
  ICashSourceOptions,
  ICashSourceSaved,
} from '@finny/shared';

import type { TCashSourceFormFile } from './types';

export const cashSourceSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  kind: z.enum(ECashSourceKind),
  bank: z.object({ id: z.string(), shortName: z.string() }).nullable(),
  walletProvider: z.string().nullable(),
  accountNumber: z.string().nullable(),
  isAccountNumberMasked: z.boolean(),
  branch: z.string().nullable(),
  currencyCode: z.string(),
  account: z.object({ id: z.string(), code: z.string(), name: z.string() }),
  custodian: z.object({ id: z.string(), fullName: z.string() }),
  minBalance: z.number().nullable(),
  maxCashBalance: z.number().nullable(),
  confirmationFile: storedFileSchema.nullable(),
  status: z.enum(ECashSourceStatus),
  isMissingFile: z.boolean(),
  needsCustodianChange: z.boolean(),
  pendingKinds: z.array(z.enum(EApprovalRequestKind)),
  withdrawableRequestId: z.string().nullable(),
  isConfirmed: z.boolean(),
  isAccountUsable: z.boolean(),
  isCurrencyActive: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ICashSource>;

export const cashSourceListSchema = z.array(cashSourceSchema);

export const cashSourceCheckSchema = z.object({
  warnings: z.array(z.enum(ECashSourceWarning)),
}) satisfies z.ZodType<ICashSourceCheck>;

export const cashSourceSavedSchema = cashSourceCheckSchema.extend({
  source: cashSourceSchema,
}) satisfies z.ZodType<ICashSourceSaved>;

export const cashSourceOptionsSchema = z.object({
  accounts: z.array(
    z.object({ id: z.string(), code: z.string(), name: z.string(), isSuggested: z.boolean() }),
  ),
  custodians: z.array(z.object({ id: z.string(), fullName: z.string() })),
  defaultCustodianId: z.string().nullable(),
}) satisfies z.ZodType<ICashSourceOptions>;

export const revealedAccountNumberSchema = z.object({ accountNumber: z.string().nullable() });

/** What the add and edit forms hold while typed in (Bảng 4.16). */
export interface ICashSourceFormValues {
  code: string;
  name: string;
  kind: ECashSourceKind;
  bankId: string;
  walletProvider: string;
  accountNumber: string;
  branch: string;
  currencyCode: string;
  accountId: string;
  custodianUserId: string;
  minBalance: number | null;
  maxCashBalance: number | null;
  confirmationFile: TCashSourceFormFile | null;
}

/**
 * An inactive source only takes a new name (issue #20): what its kind asks for is not asked again,
 * as the backend does not, and could not be mended in the form.
 */
export const cashSourceNameFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'error.codeRequired')
    .max(CASH_SOURCE_CODE_MAX_LENGTH, 'error.codeTooLong')
    .regex(CASH_SOURCE_CODE_PATTERN, 'error.codeChars'),
  name: z
    .string()
    .trim()
    .min(1, 'error.CASH_SOURCE_NAME_REQUIRED')
    .max(CASH_SOURCE_NAME_MAX_LENGTH, 'error.nameTooLong'),
  kind: z.enum(ECashSourceKind),
  bankId: z.string(),
  walletProvider: z.string().max(CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH, 'error.walletTooLong'),
  accountNumber: z
    .string()
    .max(CASH_SOURCE_ACCOUNT_NUMBER_MAX_LENGTH, 'error.accountNumberTooLong'),
  branch: z.string().max(CASH_SOURCE_BRANCH_MAX_LENGTH, 'error.branchTooLong'),
  currencyCode: z.string().min(1, 'error.currencyRequired'),
  accountId: z.string().min(1, 'error.CASH_SOURCE_ACCOUNT_REQUIRED'),
  custodianUserId: z.string().min(1, 'error.custodianRequired'),
  minBalance: z.number().nullable(),
  maxCashBalance: z.number().nullable(),
  confirmationFile: z.custom<TCashSourceFormFile>().nullable(),
}) satisfies z.ZodType<ICashSourceFormValues>;

/**
 * The checks the form makes before anything is sent, all told at once (FIN-01 mục 6 dòng 8): what
 * is required or too long (3h, 3j, 22 b), the characters of a code (FIN-02 mục 2.3 dòng 15), what
 * the kind asks for and no negative amount (3c to 3e). The rules that need the database (3a to 3k)
 * come back from `POST /cash-sources/check`, all at once. Messages are keys of the `cashSource`
 * namespace.
 */
export const cashSourceFormSchema = cashSourceNameFormSchema.superRefine((values, ctx) =>
  findCashSourceKindIssues(values).forEach(({ field, code }) => {
    ctx.addIssue({ code: 'custom', path: [field], message: `error.${code}` });
  }),
) satisfies z.ZodType<ICashSourceFormValues>;

/** "Đổi người giữ quỹ" (luồng sửa bước 2): the new custodian, chosen. */
export const custodianFormSchema = z.object({
  custodianUserId: z.string().min(1, 'error.custodianRequired'),
});

export type TCustodianFormValues = z.infer<typeof custodianFormSchema>;
