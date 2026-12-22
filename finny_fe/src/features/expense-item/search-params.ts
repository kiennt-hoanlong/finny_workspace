import { EExpenseItemStatus, EExpenseNature } from '@finny/shared';
import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { ALL_CHOICE, DEDUCTIBLE_CHOICES, EXPENSE_ITEM_PARAMS } from './config';

/** URL state of the tree: the filters, checked against their values, and the selected row. */
export const expenseItemPageSearchParams = {
  [EXPENSE_ITEM_PARAMS.search]: parseAsString.withDefault(''),
  [EXPENSE_ITEM_PARAMS.status]: parseAsStringLiteral([
    ALL_CHOICE,
    ...Object.values(EExpenseItemStatus),
  ]).withDefault(ALL_CHOICE),
  [EXPENSE_ITEM_PARAMS.nature]: parseAsStringLiteral([
    ALL_CHOICE,
    ...Object.values(EExpenseNature),
  ]).withDefault(ALL_CHOICE),
  [EXPENSE_ITEM_PARAMS.deductible]: parseAsStringLiteral(DEDUCTIBLE_CHOICES).withDefault('all'),
  [EXPENSE_ITEM_PARAMS.selected]: parseAsString,
};
