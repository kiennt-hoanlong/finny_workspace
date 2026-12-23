import { useTranslation } from 'react-i18next';

import { GridActionsCell, GridCell, MenuItem } from '@mindra-ui';

export interface IRowAction {
  id: string;
  label: string;
  isDestructive?: boolean;
  /** Pressed and still running: dimmed until the answer comes (QT-93 e). */
  isDisabled?: boolean;
  onSelect: () => void;
}

interface IRowActionsCellProps {
  /** The code of the row, so the button of each row is told apart. */
  code: string;
  actions: IRowAction[];
}

/**
 * The last cell of a row (Figma 1481:48884, 1481:76484): the names of its actions joined by "·",
 * opening the menu of them; empty when the user has none.
 */
export const RowActionsCell = ({ code, actions }: IRowActionsCellProps) => {
  const { t } = useTranslation('project');
  if (actions.length === 0) return <GridCell />;
  const label = actions.map((action) => action.label).join(t('format.actionSeparator'));
  return (
    <GridActionsCell label={label} menuLabel={t('format.actionsOf', { actions: label, code })}>
      {actions.map((action) => (
        <MenuItem
          key={action.id}
          disabled={action.isDisabled === true}
          onSelect={action.onSelect}
          variant={action.isDestructive ? 'destructive' : 'default'}
        >
          {action.label}
        </MenuItem>
      ))}
    </GridActionsCell>
  );
};
