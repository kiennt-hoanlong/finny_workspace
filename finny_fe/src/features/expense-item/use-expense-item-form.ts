import { EDocumentRequiredAt } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';

import { getNextDocumentOrder } from './expense-item-view';
import { EMPTY_EXPENSE_FORM, makeExpenseItemFormSchema } from './schemas';

import type { IExpenseItem, ISaveExpenseItemInput } from '@finny/shared';

import type { IAccountChoice } from './expense-item-view';
import type { IExpenseDocumentFormValues, IExpenseItemFormValues } from './schemas';

/** A new row of Bảng 4.8b: required, on submission, at `sortOrder`. */
export const makeEmptyDocument = (sortOrder: number): IExpenseDocumentFormValues => ({
  name: '',
  isRequired: true,
  sortOrder,
  requiredAt: EDocumentRequiredAt.OnSubmit,
});

/** The values of an item the form edits; a new one starts empty, under `parentId` if given. */
export const toExpenseItemFormValues = (
  item: IExpenseItem | null,
  parentId = '',
): IExpenseItemFormValues =>
  item
    ? {
        code: item.code,
        name: item.name,
        parentId: item.parentId ?? '',
        nature: item.nature,
        costElement: item.costElement ?? '',
        suggestedAccountId: item.suggestedAccount?.id ?? '',
        isDeductible: item.isDeductible,
        legalBasis: item.legalBasis ?? '',
        deductionCondition: item.deductionCondition ?? '',
        documents: item.documents.map((document) => ({
          name: document.name,
          isRequired: document.isRequired,
          sortOrder: document.sortOrder,
          requiredAt: document.requiredAt ?? EDocumentRequiredAt.OnSubmit,
        })),
      }
    : { ...EMPTY_EXPENSE_FORM, parentId };

/**
 * The form of "Thêm hạng mục" and "Sửa", checked by Bảng 4.8a, 4.8b before anything is sent.
 * `accounts` may load after the form opened: the check reads the last ones. `hasNewDocument` opens
 * it with an empty document row, for "Thêm hồ sơ" of the item's page.
 */
export const useExpenseItemForm = (
  item: IExpenseItem | null,
  accounts: readonly IAccountChoice[],
  hasNewDocument = false,
) => {
  const values = toExpenseItemFormValues(item);
  return useForm<IExpenseItemFormValues, unknown, ISaveExpenseItemInput>({
    resolver: zodResolver(makeExpenseItemFormSchema(item, accounts)),
    defaultValues: hasNewDocument
      ? {
          ...values,
          documents: [
            ...values.documents,
            makeEmptyDocument(getNextDocumentOrder(values.documents)),
          ],
        }
      : values,
  });
};
