import { EReportLineMethod, EReportSign, EReportTemplate, EReportTerm } from '@finny/shared';
import { z } from 'zod';

import type { IReportLine, IReportLineAccount, IReportLineAccountInput } from '@finny/shared';

const codedRefSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

export const reportLineSchema = z.object({
  id: z.string(),
  template: z.enum(EReportTemplate),
  code: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  isTotal: z.boolean(),
  formula: z.string().nullable(),
  isNegative: z.boolean(),
  accountCount: z.number().int(),
  isAssignable: z.boolean(),
}) satisfies z.ZodType<IReportLine>;

export const reportLineListSchema = z.array(reportLineSchema);

export const reportLineAccountSchema = z.object({
  id: z.string(),
  account: codedRefSchema.nullable(),
  method: z.enum(EReportLineMethod),
  contraAccount: codedRefSchema.nullable(),
  sign: z.enum(EReportSign),
  term: z.enum(EReportTerm),
  isSeeded: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IReportLineAccount>;

export const reportLineAccountListSchema = z.array(reportLineAccountSchema);

/** What the form of Bảng 4.5 holds while it is filled in: an empty select holds ''. */
export interface IReportLineAccountFormValues {
  accountId: string;
  method: '' | EReportLineMethod;
  contraAccountId: string;
  sign: '' | EReportSign;
  term: '' | EReportTerm;
}

/** 5c: a required select left empty, with the sentence of its field. */
const required = <T extends string>(values: z.ZodType<T, T>, message: string) =>
  z.union([z.literal(''), values]).transform((value, ctx): T => {
    if (value !== '') return value;
    ctx.addIssue({ code: 'custom', message });
    return z.NEVER;
  });

export const reportLineAccountFormSchema = z.object({
  accountId: required(z.string(), 'error.required.accountId'),
  method: required(z.enum(EReportLineMethod), 'error.required.method'),
  contraAccountId: z.string().transform((value) => (value === '' ? null : value)),
  sign: required(z.enum(EReportSign), 'error.required.sign'),
  term: required(z.enum(EReportTerm), 'error.required.term'),
}) satisfies z.ZodType<IReportLineAccountInput, IReportLineAccountFormValues>;
