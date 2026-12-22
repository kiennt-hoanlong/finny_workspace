import { APP_PATHS } from '@/constants';

/** "Danh mục › Hạng mục chi phí" (FIN-02 UC 4.8, 4.9). */
export const EXPENSE_ITEMS_PATH = APP_PATHS.expenseItems;

/** The search params of the tree: the filters, and the row selected after a write (QT-93 a). */
export const EXPENSE_ITEM_PARAMS = {
  search: 'q',
  status: 'status',
  nature: 'nature',
  deductible: 'deductible',
  selected: 'item',
} as const;

/** "Được trừ khi tính thuế thu nhập doanh nghiệp" as a filter. */
export const DEDUCTIBLE_CHOICES = ['all', 'yes', 'no'] as const;

export type TDeductibleChoice = (typeof DEDUCTIBLE_CHOICES)[number];

/** "Tất cả" of the status and nature filters. */
export const ALL_CHOICE = 'all';
