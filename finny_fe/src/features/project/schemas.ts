import {
  ECatalogStatus,
  EExpenseItemStatus,
  EExpenseNature,
  EProjectStatus,
  PROJECT_CODE_MAX_LENGTH,
  PROJECT_CODE_PATTERN,
  PROJECT_NAME_MAX_LENGTH,
  PROJECT_SUB_ITEM_CODE_MAX_LENGTH,
  PROJECT_SUB_ITEM_NAME_MAX_LENGTH,
} from '@finny/shared';
import { z } from 'zod';

import { dayBoxSchema } from '@/lib';
import { readIsoDate } from '@mindra-ui';

import type {
  IProject,
  IProjectDetail,
  IProjectFormOptions,
  IProjectSubItem,
  ISaveProjectInput,
  ISaveProjectSubItemInput,
} from '@finny/shared';

const customerSchema = z.object({ id: z.string(), code: z.string(), name: z.string() });

const managerSchema = z.object({ id: z.string(), fullName: z.string(), isResigned: z.boolean() });

export const projectSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  customer: customerSchema.nullable(),
  manager: managerSchema.nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  status: z.enum(EProjectStatus),
  isUsed: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IProject>;

export const projectListSchema = z.array(projectSchema);

const costTypeSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.enum(EExpenseItemStatus),
  isDeductible: z.boolean(),
  deductionCondition: z.string().nullable(),
  requiredDocuments: z.array(z.string()),
});

export const subItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  costType: costTypeSchema,
  status: z.enum(ECatalogStatus),
  isUsed: z.boolean(),
  updatedAt: z.string(),
}) satisfies z.ZodType<IProjectSubItem>;

export const projectDetailSchema = projectSchema.extend({
  subItems: z.array(subItemSchema),
}) satisfies z.ZodType<IProjectDetail>;

export const projectFormOptionsSchema = z.object({
  customers: z.array(customerSchema),
  managers: z.array(managerSchema),
  costTypes: z.array(costTypeSchema),
  projectCost: z.object({
    code: z.string(),
    name: z.string(),
    nature: z.enum(EExpenseNature),
    suggestedAccount: z.object({ code: z.string(), name: z.string() }).nullable(),
  }),
}) satisfies z.ZodType<IProjectFormOptions>;

/** The form of "Thêm dự án" and "Sửa": selects hold `''` for "none", dates are as `DateInput` holds them. */
export interface IProjectFormValues {
  code: string;
  name: string;
  customerPartnerId: string;
  managerUserId: string;
  startDate: string | null;
  endDate: string | null;
}

export const EMPTY_PROJECT_FORM: IProjectFormValues = {
  code: '',
  name: '',
  customerPartnerId: '',
  managerUserId: '',
  startDate: null,
  endDate: null,
};

/** An empty code is said by its own sentence (3c), not by the charset one. */
const isCodeAllowed = (code: string): boolean => code === '' || PROJECT_CODE_PATTERN.test(code);

const orNull = (value: string): string | null => (value === '' ? null : value);

/**
 * Bảng 4.15 and the checks of bước 3 the browser can make (3b, 3c, 2.3 dòng 15). The messages are
 * keys of the `project` namespace; the backend checks every rule again.
 */
export const projectFormSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'error.codeRequired')
      .max(PROJECT_CODE_MAX_LENGTH, 'error.codeTooLong')
      .refine(isCodeAllowed, 'error.codeChars'),
    name: z
      .string()
      .trim()
      .min(1, 'error.nameRequired')
      .max(PROJECT_NAME_MAX_LENGTH, 'error.nameTooLong'),
    customerPartnerId: z.string(),
    managerUserId: z.string(),
    startDate: dayBoxSchema,
    endDate: dayBoxSchema,
  })
  .superRefine(({ startDate, endDate }, context) => {
    // Compared once both are real days: a text that is no day has its own sentence.
    const [firstDay, lastDay] = [readIsoDate(startDate), readIsoDate(endDate)];
    if (firstDay !== null && lastDay !== null && lastDay < firstDay) {
      context.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'error.PROJECT_END_BEFORE_START',
      });
    }
  })
  .transform((form): ISaveProjectInput => ({
    code: form.code,
    name: form.name,
    customerPartnerId: orNull(form.customerPartnerId),
    managerUserId: orNull(form.managerUserId),
    startDate: form.startDate,
    endDate: form.endDate,
  })) satisfies z.ZodType<ISaveProjectInput, IProjectFormValues>;

/** The form of "Thêm hạng mục con" and "Sửa": `costTypeId` is `''` until one is chosen. */
export interface ISubItemFormValues {
  code: string;
  name: string;
  costTypeId: string;
}

export const EMPTY_SUB_ITEM_FORM: ISubItemFormValues = { code: '', name: '', costTypeId: '' };

/** Bảng 4.15b and hạng mục con 1e. */
export const subItemFormSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'error.subItemCodeRequired')
    .max(PROJECT_SUB_ITEM_CODE_MAX_LENGTH, 'error.subItemCodeTooLong')
    .refine(isCodeAllowed, 'error.subItemCodeChars'),
  name: z
    .string()
    .trim()
    .min(1, 'error.subItemNameRequired')
    .max(PROJECT_SUB_ITEM_NAME_MAX_LENGTH, 'error.subItemNameTooLong'),
  costTypeId: z.string().min(1, 'error.PROJECT_SUB_ITEM_COST_TYPE_REQUIRED'),
}) satisfies z.ZodType<ISaveProjectSubItemInput, ISubItemFormValues>;
