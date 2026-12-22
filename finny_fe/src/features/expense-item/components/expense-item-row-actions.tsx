import { useTranslation } from 'react-i18next';

import { Badge, GridActionsCell, GridCell, MenuItem } from '@mindra-ui';

import {
  getItemActions,
  getNamedActions,
  isProjectCostItem,
  isStatusAction,
} from '../expense-item-view';

import type { IExpenseItem } from '@finny/shared';

import type { IExpenseItemPermissions, TExpenseItemAction } from '../expense-item-view';

interface IExpenseItemRowActionsProps {
  item: IExpenseItem;
  permissions: IExpenseItemPermissions;
  isPending: boolean;
  onAction: (action: TExpenseItemAction, item: IExpenseItem) => void;
}

/**
 * The last cell of a row (Figma 1476:318473): the names of its actions joined by "·", opening the
 * menu of them; "Cố định" for "Chi phí cho dự án" (QT-38 d).
 */
export const ExpenseItemRowActions = ({
  item,
  permissions,
  isPending,
  onAction,
}: IExpenseItemRowActionsProps) => {
  const { t } = useTranslation('expenseItem');
  const actions = getItemActions(item, permissions);

  if (actions.length === 0) {
    return (
      <GridCell>
        {isProjectCostItem(item) ? <Badge variant="secondary">{t('badge.fixed')}</Badge> : null}
      </GridCell>
    );
  }
  const label = getNamedActions(item, actions)
    .map((action) => t(`action.${action}`))
    .join(t('format.actionSeparator'));
  return (
    <GridActionsCell
      label={label}
      menuLabel={t('format.actionsOf', { actions: label, code: item.code })}
    >
      {actions.map((action) => (
        <MenuItem
          key={action}
          disabled={isStatusAction(action) ? isPending : false}
          onSelect={() => onAction(action, item)}
          variant={action === 'delete' ? 'destructive' : 'default'}
        >
          {t(`action.${action}`)}
        </MenuItem>
      ))}
    </GridActionsCell>
  );
};
