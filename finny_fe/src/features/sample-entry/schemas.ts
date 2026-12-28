import {
  ECashFlowClassification,
  ECatalogStatus,
  EEntryAmountMethod,
  SAMPLE_ENTRY_CODE_MAX_LENGTH,
  SAMPLE_ENTRY_CODE_PATTERN,
  SAMPLE_ENTRY_NAME_MAX_LENGTH,
  SAMPLE_ENTRY_TEXT_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import type { ICashFlowTarget, ISampleEntry, ISampleEntryNextCode } from '@finny/shared';

const refSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

const cashFlowTargetSchema = z.object({
  classification: z.enum(ECashFlowClassification),
  indicator: refSchema.nullable(),
}) satisfies z.ZodType<ICashFlowTarget>;

/** Bảng 4.11a dòng 7: where the cash lines go; empty without a cash line. */
export const cashFlowTargetsSchema = z.array(cashFlowTargetSchema);

export const sampleEntrySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  voucherType: refSchema.nullable(),
  expenseItem: refSchema.nullable(),
  description: z.string().nullable(),
  keywords: z.string().nullable(),
  isSeeded: z.boolean(),
  isUsed: z.boolean(),
  status: z.enum(ECatalogStatus),
  lines: z.array(
    z.object({
      lineNo: z.number().int(),
      debitAccount: refSchema,
      creditAccount: refSchema,
      amountMethod: z.enum(EEntryAmountMethod).nullable(),
      description: z.string().nullable(),
    }),
  ),
  cashFlowTargets: cashFlowTargetsSchema,
  updatedAt: z.string(),
}) satisfies z.ZodType<ISampleEntry>;

export const sampleEntryListSchema = z.array(sampleEntrySchema);

export const sampleEntryNextCodeSchema = z.object({
  code: z.string(),
}) satisfies z.ZodType<ISampleEntryNextCode>;

/** Values of a select left empty: no voucher type or expense item. */
const choice = z.string();

/** 4c: both accounts of a line. */
const requiredAccount = z.string().min(1, 'error.SAMPLE_ENTRY_LINE_ACCOUNT_MISSING');

/** Bảng 4.11b dòng 1: what is wrong with a line number on its own, or `null`. */
export const getLineNoProblem = (lineNo: number): string | null => {
  if (Number.isNaN(lineNo)) return 'error.lineNoRequired';
  return Number.isSafeInteger(lineNo) && lineNo >= 1 ? null : 'error.lineNoInvalid';
};

/** 4e: the whole numbers from 1 that several lines hold. */
export const findTakenLineNos = (lines: readonly { lineNo: number }[]): number[] => {
  const lineNos = lines.map(({ lineNo }) => lineNo).filter((no) => getLineNoProblem(no) === null);
  return [...new Set(lineNos.filter((no, index) => lineNos.indexOf(no) !== index))];
};

/** A row of Bảng 4.11b. */
export const sampleEntryLineFormSchema = z.object({
  // An emptied number box holds NaN. Taken as a value: a type error would skip the other checks.
  lineNo: z.union([z.number(), z.nan()]).superRefine((lineNo, context) => {
    const message = getLineNoProblem(lineNo);
    if (message) context.addIssue({ code: 'custom', message });
  }),
  debitAccountId: requiredAccount,
  creditAccountId: requiredAccount,
  amountMethod: z.union([z.enum(EEntryAmountMethod), z.literal('')]),
  description: z.string().max(SAMPLE_ENTRY_TEXT_MAX_LENGTH),
});

/**
 * "Thêm nghiệp vụ mẫu" and "Sửa" (Bảng 4.11a). The browser checks what the form alone decides
 * (MSG-CHUNG-14, MSG-CHUNG-19, lengths, 4b to 4e), so one "Lưu" names every wrong field (FIN-01
 * mục 6 dòng 8); the backend checks them again, with 4a.
 */
export const sampleEntryFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'error.codeRequired')
    .max(SAMPLE_ENTRY_CODE_MAX_LENGTH)
    .regex(SAMPLE_ENTRY_CODE_PATTERN, 'error.codeCharacters'),
  name: z
    .string()
    .trim()
    .min(1, 'error.SAMPLE_ENTRY_NAME_REQUIRED')
    .max(SAMPLE_ENTRY_NAME_MAX_LENGTH),
  voucherTypeId: choice,
  expenseItemId: choice,
  description: z.string().max(SAMPLE_ENTRY_TEXT_MAX_LENGTH),
  keywords: z.string().max(SAMPLE_ENTRY_TEXT_MAX_LENGTH),
  lines: z
    .array(sampleEntryLineFormSchema)
    .min(1, 'error.SAMPLE_ENTRY_NO_LINES')
    .superRefine((lines, context) => {
      const taken = findTakenLineNos(lines);
      lines.forEach(({ lineNo }, index) => {
        if (!taken.includes(lineNo)) return;
        const message = 'error.SAMPLE_ENTRY_LINE_NO_TAKEN';
        context.addIssue({ code: 'custom', path: [index, 'lineNo'], message });
      });
    }),
});

export type TSampleEntryFormValues = z.infer<typeof sampleEntryFormSchema>;

export type TSampleEntryLineFormValues = z.infer<typeof sampleEntryLineFormSchema>;
