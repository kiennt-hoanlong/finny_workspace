import {
  ECatalogStatus,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  ETransactionKind,
} from '@finny/shared';
import { z } from 'zod';

import type { IDefaultAccount, IDefaultAccountInput } from '@finny/shared';

const codedRefSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

export const defaultAccountSchema = z.object({
  id: z.string(),
  company: z.object({ id: z.string(), name: z.string() }).nullable(),
  voucherType: codedRefSchema.nullable(),
  transactionKind: z.enum(ETransactionKind).nullable(),
  lineRole: z.enum(EEntryLineRole),
  side: z.enum(EEntrySide),
  account: codedRefSchema,
  status: z.enum(ECatalogStatus),
  updatedAt: z.string(),
}) satisfies z.ZodType<IDefaultAccount>;

export const defaultAccountListSchema = z.array(defaultAccountSchema);

/** What the form of Bảng 4.12 holds while it is filled in: an empty select holds ''. */
export interface IDefaultAccountFormValues {
  scope: EDefaultAccountScope;
  voucherTypeId: string;
  transactionKind: '' | ETransactionKind;
  lineRole: '' | EEntryLineRole;
  side: '' | EEntrySide;
  accountId: string;
}

/** 3b: a required select left empty, with the sentence of its field. */
const required = <T extends string>(values: z.ZodType<T, T>, message: string) =>
  z.union([z.literal(''), values]).transform((value, ctx): T => {
    if (value !== '') return value;
    ctx.addIssue({ code: 'custom', message });
    return z.NEVER;
  });

const toNullable = <T extends string>(value: '' | T): T | null => (value === '' ? null : value);

export const defaultAccountFormSchema = z.object({
  scope: z.enum(EDefaultAccountScope),
  voucherTypeId: z.string().transform(toNullable),
  transactionKind: z.union([z.literal(''), z.enum(ETransactionKind)]).transform(toNullable),
  lineRole: required(z.enum(EEntryLineRole), 'error.required.lineRole'),
  side: required(z.enum(EEntrySide), 'error.required.side'),
  accountId: required(z.string(), 'error.required.accountId'),
}) satisfies z.ZodType<IDefaultAccountInput, IDefaultAccountFormValues>;
