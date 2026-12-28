import {
  ECostElement,
  EDocumentRequiredAt,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EXPENSE_ITEM_CODE_MAX_LENGTH,
  EXPENSE_ITEM_CODE_PATTERN,
  EXPENSE_ITEM_DOCUMENT_MAX_ORDER,
  EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
  EXPENSE_ITEM_NAME_MAX_LENGTH,
  findExpenseAccountRefusal,
  foldSearchText,
  needsCostElement,
} from '@finny/shared';
import { z } from 'zod';

import type { IExpenseItem, ISaveExpenseItemInput } from '@finny/shared';

import type { IAccountChoice } from './expense-item-view';

const documentSchema = z.object({
  name: z.string(),
  isRequired: z.boolean(),
  sortOrder: z.number(),
  requiredAt: z.enum(EDocumentRequiredAt).nullable(),
});

export const expenseItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  parentId: z.string().nullable(),
  level: z.number(),
  nature: z.enum(EExpenseNature),
  costElement: z.enum(ECostElement).nullable(),
  suggestedAccount: z.object({ id: z.string(), code: z.string(), name: z.string() }).nullable(),
  isDeductible: z.boolean(),
  isSystem: z.boolean(),
  legalBasis: z.string().nullable(),
  deductionCondition: z.string().nullable(),
  status: z.enum(EExpenseItemStatus),
  isUsed: z.boolean(),
  missing: z.array(z.enum(EExpenseItemMissing)),
  documents: z.array(documentSchema),
  updatedAt: z.string(),
}) satisfies z.ZodType<IExpenseItem>;

export const expenseItemListSchema = z.array(expenseItemSchema);

/** A row of Bảng 4.8b while typed; `sortOrder` is `null` while its box is empty. */
export interface IExpenseDocumentFormValues {
  name: string;
  isRequired: boolean;
  sortOrder: number | null;
  requiredAt: EDocumentRequiredAt;
}

/** The form of "Thêm hạng mục" and "Sửa": selects hold `''` for "none". */
export interface IExpenseItemFormValues {
  code: string;
  name: string;
  parentId: string;
  nature: EExpenseNature;
  costElement: ECostElement | '';
  suggestedAccountId: string;
  isDeductible: boolean;
  legalBasis: string;
  deductionCondition: string;
  documents: IExpenseDocumentFormValues[];
}

export const EMPTY_EXPENSE_FORM: IExpenseItemFormValues = {
  code: '',
  name: '',
  parentId: '',
  nature: EExpenseNature.Admin,
  costElement: '',
  suggestedAccountId: '',
  isDeductible: true,
  legalBasis: '',
  deductionCondition: '',
  documents: [],
};

/** 5f: said once under the table, not in the row (Figma 1476:316588). */
export const DOCUMENT_NAME_TAKEN_KEY = 'error.EXPENSE_ITEM_DOCUMENT_NAME_TAKEN';

const orNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

/**
 * Bảng 4.8a, 4.8b and the checks of 4.8 bước 5 the browser can make (5a, 5d to 5g). `current` is the
 * item edited, `null` for a new one; `accounts` are the choices of the suggested account. The
 * messages are keys of the `expenseItem` namespace; the backend checks every rule again.
 */
export const makeExpenseItemFormSchema = (
  current: Pick<IExpenseItem, 'code' | 'isSystem'> | null,
  accounts: readonly Pick<IAccountChoice, 'id' | 'code'>[] = [],
) =>
  z
    .object({
      code: z
        .string()
        .trim()
        .min(1, 'error.codeRequired')
        .max(EXPENSE_ITEM_CODE_MAX_LENGTH, 'error.codeTooLong')
        .regex(EXPENSE_ITEM_CODE_PATTERN, 'error.codeChars'),
      name: z
        .string()
        .trim()
        .min(1, 'error.nameRequired')
        .max(EXPENSE_ITEM_NAME_MAX_LENGTH, 'error.nameTooLong'),
      parentId: z.string(),
      nature: z.enum(EExpenseNature),
      costElement: z.enum(ECostElement).or(z.literal('')),
      suggestedAccountId: z.string(),
      isDeductible: z.boolean(),
      legalBasis: z.string(),
      deductionCondition: z.string(),
      documents: z.array(
        z.object({
          name: z
            .string()
            .trim()
            .min(1, 'error.documentNameRequired')
            .max(EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH, 'error.documentNameTooLong'),
          isRequired: z.boolean(),
          sortOrder: z
            .number('error.sortOrderRequired')
            .int()
            .min(0)
            .max(EXPENSE_ITEM_DOCUMENT_MAX_ORDER, 'error.sortOrderTooBig')
            .nullable()
            .refine((order) => order !== null, 'error.sortOrderRequired'),
          requiredAt: z.enum(EDocumentRequiredAt),
        }),
      ),
    })
    .superRefine((form, context) => {
      if (needsCostElement(form.nature, current) && form.costElement === '') {
        context.addIssue({
          code: 'custom',
          path: ['costElement'],
          message: 'error.costElementRequired',
        });
      }
      const account = accounts.find(({ id }) => id === form.suggestedAccountId);
      const refusal = account ? findExpenseAccountRefusal(form.nature, account.code) : null;
      if (refusal) {
        context.addIssue({
          code: 'custom',
          path: ['suggestedAccountId'],
          message: `error.${refusal}`,
        });
      }
      const seen = new Set<string>();
      form.documents.forEach((document, index) => {
        const folded = foldSearchText(document.name);
        if (seen.has(folded)) {
          context.addIssue({
            code: 'custom',
            path: ['documents', index, 'name'],
            message: DOCUMENT_NAME_TAKEN_KEY,
          });
        }
        seen.add(folded);
      });
    })
    .transform((form): ISaveExpenseItemInput => ({
      code: form.code,
      name: form.name,
      parentId: orNull(form.parentId),
      nature: form.nature,
      costElement:
        needsCostElement(form.nature, current) && form.costElement !== '' ? form.costElement : null,
      suggestedAccountId: orNull(form.suggestedAccountId),
      isDeductible: form.isDeductible,
      legalBasis: orNull(form.legalBasis),
      deductionCondition: orNull(form.deductionCondition),
      documents: form.documents.map((document, index) => ({
        name: document.name,
        isRequired: document.isRequired,
        sortOrder: document.sortOrder ?? index + 1,
        requiredAt: document.isRequired ? document.requiredAt : null,
      })),
    })) satisfies z.ZodType<ISaveExpenseItemInput, IExpenseItemFormValues>;
