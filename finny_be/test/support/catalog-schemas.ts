import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECatalogStatus,
  EEntryAmountMethod,
  EEntryLineRole,
  EEntrySide,
  EReportLineMethod,
  EReportSign,
  EReportTemplate,
  EReportTerm,
  ETransactionKind,
  ICashFlowLookup,
  ICashFlowMapping,
  ICashFlowMappingChoices,
  ICashFlowTarget,
  IDefaultAccount,
  IReportLine,
  IReportLineAccount,
  ISampleEntry,
} from '@finny/shared';
import { z } from 'zod';
import { codedRefSchema } from './schemas';

/** Where the mapping of UC 4.19 sends a cash line. */
export const cashFlowTargetSchema = z.strictObject({
  classification: z.enum(ECashFlowClassification),
  indicator: codedRefSchema.nullable(),
}) satisfies z.ZodType<ICashFlowTarget>;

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
  cashFlowTargets: z.array(cashFlowTargetSchema),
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
  updatedAt: z.iso.datetime(),
}) satisfies z.ZodType<IDefaultAccount>;

/** The answers of the FIN-02 routes of "Chỉ tiêu báo cáo" (UC 4.5). */
export const reportLineSchema = z.strictObject({
  id: z.uuid(),
  template: z.enum(EReportTemplate),
  code: z.string(),
  name: z.string(),
  parentId: z.uuid().nullable(),
  isTotal: z.boolean(),
  formula: z.string().nullable(),
  isNegative: z.boolean(),
  accountCount: z.number().int(),
  isAssignable: z.boolean(),
}) satisfies z.ZodType<IReportLine>;

export const reportLineAccountSchema = z.strictObject({
  id: z.uuid(),
  account: codedRefSchema.nullable(),
  method: z.enum(EReportLineMethod),
  contraAccount: codedRefSchema.nullable(),
  sign: z.enum(EReportSign),
  term: z.enum(EReportTerm),
  isSeeded: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IReportLineAccount>;

/** The answers of the FIN-02 routes of "Nối lưu chuyển tiền" (UC 4.19). */
export const cashFlowMappingSchema = z.strictObject({
  id: z.uuid(),
  direction: z.enum(ECashFlowDirection),
  contraAccount: codedRefSchema,
  sampleEntry: codedRefSchema.nullable(),
  indicator: codedRefSchema.nullable(),
  isSeeded: z.boolean(),
  updatedByName: z.string().nullable(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ICashFlowMapping>;

export const cashFlowMappingChoicesSchema = z.strictObject({
  indicators: z.array(codedRefSchema),
  sampleEntries: z.array(codedRefSchema),
}) satisfies z.ZodType<ICashFlowMappingChoices>;

export const cashFlowLookupSchema = cashFlowTargetSchema.extend({
  mapping: cashFlowMappingSchema.nullable(),
}) satisfies z.ZodType<ICashFlowLookup>;
