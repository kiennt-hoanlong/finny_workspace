import { EApiErrorCode } from '@finny/shared';

import { isApiError } from '@/lib';

import type { IExpenseItemFormValues } from './schemas';

/** The error type of a sentence the backend gave: shown as it is, not read as an i18n key. */
export const REFUSED_FIELD_ERROR = 'refused';

type TRefusedField = keyof Pick<
  IExpenseItemFormValues,
  'code' | 'name' | 'parentId' | 'costElement' | 'suggestedAccountId'
>;

const REFUSED_FIELDS: Partial<Record<EApiErrorCode, TRefusedField>> = {
  [EApiErrorCode.ExpenseItemCodeTaken]: 'code',
  [EApiErrorCode.ExpenseItemCodeLocked]: 'code',
  [EApiErrorCode.ExpenseItemNameTaken]: 'name',
  [EApiErrorCode.ExpenseItemNameTakenInactive]: 'name',
  [EApiErrorCode.ExpenseItemParentNotGroup]: 'parentId',
  [EApiErrorCode.ExpenseItemParentInactive]: 'parentId',
  [EApiErrorCode.ExpenseItemCostElementRequired]: 'costElement',
  [EApiErrorCode.ExpenseItemAccountNotForNature]: 'suggestedAccountId',
  [EApiErrorCode.ExpenseItemOtherNeeds811]: 'suggestedAccountId',
  [EApiErrorCode.ExpenseItemAccountInactive]: 'suggestedAccountId',
  [EApiErrorCode.ExpenseItemAccountNotShared]: 'suggestedAccountId',
};

/** The box a refusal of 4.8 bước 5 is about (Figma 752:28145, 1476:316079), if there is one. */
export const getRefusedField = (error: unknown): TRefusedField | undefined =>
  isApiError(error) ? REFUSED_FIELDS[error.code] : undefined;
