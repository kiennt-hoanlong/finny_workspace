import {
  BANK_ACCOUNT_NO_PATTERN,
  EApiErrorCode,
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  normalizePayrollAccountNo,
} from '@finny/shared';
import { z } from 'zod';

import { codedRefSchema } from '@/lib';

import type {
  IPayrollRequestRow,
  IPayrollRequestSummary,
  ISubmittedPayrollRequest,
} from '@finny/shared';

/** Backend responses are external data: parse them against the contract in `@finny/shared`. */
export const payrollRequestSummarySchema = z.object({
  id: z.string(),
  kind: z.enum(EPayrollRequestKind),
  submittedAt: z.string(),
  submittedBy: z.string(),
  confirmerRole: z.enum(EPayrollConfirmerRole).nullable(),
}) satisfies z.ZodType<IPayrollRequestSummary>;

/** The requests of one record (Bảng 3.8), on "Hồ sơ của tôi" and on the record page alike. */
export const payrollRequestRowsSchema = z.array(
  z.object({
    id: z.string(),
    kind: z.enum(EPayrollRequestKind),
    submittedAt: z.string(),
    submittedBy: z.string(),
    newBank: codedRefSchema.nullable(),
    newAccountNo: z.string().nullable(),
    status: z.enum(EPayrollRequestStatus),
    decidedBy: z.string().nullable(),
    decidedAt: z.string().nullable(),
    rejectReason: z.string().nullable(),
    documentName: z.string().nullable(),
    canOpenDocument: z.boolean(),
    // A backend from before the field takes no request without its document: none is marked.
    isMissingFile: z.boolean().default(false),
  }) satisfies z.ZodType<IPayrollRequestRow>,
);

export const submittedPayrollRequestSchema = z.object({
  request: payrollRequestSummarySchema,
  confirmer: z
    .object({
      role: z.enum(EPayrollConfirmerRole),
      companyName: z.string(),
      isOtherCompany: z.boolean(),
    })
    .nullable(),
}) satisfies z.ZodType<ISubmittedPayrollRequest>;

const FORM_SHAPE = {
  bankId: z.string(),
  accountNo: z.string(),
  holder: z.string(),
  reason: z.string(),
  /**
   * The bank document picked; it is uploaded when the request is sent. None is fine: the request is
   * then marked "Thiếu tệp" (Đ2h).
   */
  document: z.instanceof(File).nullable(),
};

export type TPayrollRequestFormValues = z.infer<z.ZodObject<typeof FORM_SHAPE>>;
export type TPayrollRequestField = keyof TPayrollRequestFormValues;

const isBlank = (value: string): boolean => value.trim() === '';

/**
 * The form of a request (Bảng 4.8b), checked before the document is uploaded: Đ2a, Đ2b. A message
 * is the code the backend answers for the same rule, so one sentence of the `payrollRequest`
 * namespace serves both. A removal asks for a reason only (QT-44.2 h).
 */
export const composePayrollRequestFormSchema = (kind: EPayrollRequestKind) =>
  z.object(FORM_SHAPE).superRefine((values, context) => {
    const refuse = (field: TPayrollRequestField, code: EApiErrorCode): void => {
      context.addIssue({ code: 'custom', path: [field], message: code });
    };
    if (kind !== EPayrollRequestKind.Remove) {
      // Đ2a: a number with nothing left once spaces and dashes go is missing, not badly formed.
      const accountNo = normalizePayrollAccountNo(values.accountNo);
      if (isBlank(values.bankId)) refuse('bankId', EApiErrorCode.FieldRequired);
      if (isBlank(accountNo)) refuse('accountNo', EApiErrorCode.FieldRequired);
      else if (!BANK_ACCOUNT_NO_PATTERN.test(accountNo)) {
        refuse('accountNo', EApiErrorCode.BankAccountNoInvalid);
      }
      if (isBlank(values.holder)) refuse('holder', EApiErrorCode.FieldRequired);
    }
    if (isBlank(values.reason)) refuse('reason', EApiErrorCode.FieldRequired);
  });
