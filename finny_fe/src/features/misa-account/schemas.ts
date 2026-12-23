import { z } from 'zod';

import type { IMisaAccount, IMisaAccountExport } from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const misaAccountSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  finnyAccount: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  editedBy: z.object({ id: z.string(), name: z.string() }).nullable(),
  editedAt: z.string().nullable(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IMisaAccount>;

export const misaAccountListSchema = z.array(misaAccountSchema);

export const misaAccountExportSchema = z.object({
  companyName: z.string(),
  exportedAt: z.string(),
  exportedBy: z.string(),
  rows: misaAccountListSchema,
}) satisfies z.ZodType<IMisaAccountExport>;

/** "Sửa" (bước 3): one account, never left empty (3b). The message is a key of `misaAccount`. */
export const misaAccountFormSchema = z.object({
  finnyAccountId: z.string().min(1, 'error.MISA_ACCOUNT_FINNY_REQUIRED'),
});

export type TMisaAccountFormValues = z.infer<typeof misaAccountFormSchema>;
