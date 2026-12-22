import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import { getItemActions, isStatusAction } from '../expense-item-view';

import type { IExpenseItem } from '@finny/shared';

import type { IExpenseItemPermissions, TExpenseItemAction } from '../expense-item-view';

interface IExpenseItemDetailActionsProps {
  item: IExpenseItem;
  permissions: IExpenseItemPermissions;
  isPending: boolean;
  onAction: (action: TExpenseItemAction, item: IExpenseItem) => void;
}

/** "Xóa" first, so that "Sửa" and "Kích hoạt" end the row as in Figma 673:155362. */
const ORDER: readonly TExpenseItemAction[] = [
  'delete',
  'edit',
  'deactivate',
  'reactivate',
  'activate',
];

/** The buttons of the item's page (4.8, 4.9); "Kích hoạt" is the main one. */
export const ExpenseItemDetailActions = ({
  item,
  permissions,
  isPending,
  onAction,
}: IExpenseItemDetailActionsProps) => {
  const { t } = useTranslation('expenseItem');
  const actions = getItemActions(item, permissions);

  return ORDER.filter((action) => actions.includes(action)).map((action) => (
    <Button
      key={action}
      disabled={isStatusAction(action) ? isPending : false}
      onClick={() => onAction(action, item)}
      variant={action === 'activate' ? 'default' : 'outline'}
    >
      {t(`action.${action}`)}
    </Button>
  ));
};
