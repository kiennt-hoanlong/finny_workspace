import { APP_PATHS } from '@/constants';

import { ExpenseItemDetailPage } from './expense-item-detail-page';
import { ExpenseItemsPage } from './expense-items-page';

import type { RouteObject } from 'react-router';

/** FIN-02 UC 4.8, 4.9: the tree of expense items, and the page of one item. */
export const EXPENSE_ITEM_ROUTE: RouteObject = {
  path: APP_PATHS.expenseItems,
  children: [
    { index: true, element: <ExpenseItemsPage /> },
    { path: ':id', element: <ExpenseItemDetailPage /> },
  ],
};
