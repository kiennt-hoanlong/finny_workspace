import {
  ECatalogStatus,
  EEntryAmountMethod,
  EEntryLineRole,
  EEntrySide,
  ETransactionKind,
  IDefaultAccount,
  ISampleEntry,
} from '@finny/shared';
import { z } from 'zod';
import { codedRefSchema } from './schemas';

/** The answers of the FIN-02 routes of "Nghiệp vụ mẫu" (UC 4.11), checked against the contract. */
export const sampleEntrySchema = z.strictObject({
  id: z.uuid(),
  code: z.string(),
  name: z.string(),
  voucherType: codedRefSchema.nullable(),
  expenseItem: codedRefSchema.nullable(),
  description: z.string().nullable(),
  keywords: z.string().nullable(),
  isSeeded: z.boolean(),
  isUsed: z.boolean(),
  status: z.enum(ECatalogStatus),
  lines: z.array(
    z.strictObject({
      lineNo: z.number().int(),
      debitAccount: codedRefSchema,
      creditAccount: codedRefSchema,
      amountMethod: z.enum(EEntryAmountMethod).nullable(),
      description: z.string().nullable(),
    }),
  ),
  updatedAt: z.string(),
}) satisfies z.ZodType<ISampleEntry>;

/** The answers of the FIN-02 routes of "Tài khoản ngầm định" (UC 4.12). */
export const defaultAccountSchema = z.strictObject({
  id: z.uuid(),
  company: z.strictObject({ id: z.uuid(), name: z.string() }).nullable(),
  voucherType: codedRefSchema.nullable(),
  transactionKind: z.enum(ETransactionKind).nullable(),
  lineRole: z.enum(EEntryLineRole),
  side: z.enum(EEntrySide),
  account: codedRefSchema,
  status: z.enum(ECatalogStatus),
}) satisfies z.ZodType<IDefaultAccount>;
