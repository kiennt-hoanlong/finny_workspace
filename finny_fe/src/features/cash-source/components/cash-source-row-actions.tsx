import { Fragment } from 'react';

import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  MoreHorizontalIcon,
  Tooltip,
} from '@mindra-ui';

import { splitCashSourceActions } from '../cash-source-view';
import styles from './cash-source.module.css';

import type {
  ICashSourceActionItem,
  ICashSourceActions,
  TCashSourceAction,
} from '../cash-source-view';

interface ICashSourceRowActionsProps {
  /** The code of the row, naming its "⋯" button. */
  code: string;
  actions: ICashSourceActions;
  isBusy: boolean;
  onAction: (action: TCashSourceAction) => void;
}

const LABEL_KEYS: Record<TCashSourceAction, string> = {
  edit: 'action.edit',
  changeCustodian: 'action.changeCustodian',
  deactivate: 'action.deactivate',
  reactivate: 'action.reactivate',
  delete: 'action.delete',
  withdraw: 'action.withdraw',
};

interface IRowButtonProps {
  item: ICashSourceActionItem;
  isBusy: boolean;
  onAction: (action: TCashSourceAction) => void;
}

/** The button on the row; held by the CEO's decision, dimmed and saying why (QT-93 f). */
const RowButton = ({ item, isBusy, onAction }: IRowButtonProps) => {
  const { t } = useTranslation('cashSource');
  const label = t(LABEL_KEYS[item.action]);
  if (item.state === 'locked') {
    return (
      <Tooltip content={t('locked')}>
        <Button aria-disabled className={styles.dimmed} size="sm" variant="ghost">
          {label}
        </Button>
      </Tooltip>
    );
  }
  return (
    <Button disabled={isBusy} onClick={() => onAction(item.action)} size="sm" variant="ghost">
      {label}
    </Button>
  );
};

interface IRowMenuItemProps {
  item: ICashSourceActionItem;
  onAction: (action: TCashSourceAction) => void;
}

/** An item of "⋯"; held by the CEO's decision, disabled with the reason under it (QT-93 f). */
const RowMenuItem = ({ item, onAction }: IRowMenuItemProps) => {
  const { t } = useTranslation('cashSource');
  const isLocked = item.state === 'locked';
  return (
    <MenuItem
      disabled={isLocked}
      onSelect={() => onAction(item.action)}
      variant={item.action === 'delete' ? 'destructive' : 'default'}
    >
      <span className={styles.menuItemText}>
        {t(LABEL_KEYS[item.action])}
        {isLocked ? (
          <span className={cn(styles.menuItemHint, 'mindra-text-xs-regular')}>{t('locked')}</span>
        ) : null}
      </span>
    </MenuItem>
  );
};

/**
 * The actions at the end of a row (Figma 743:122734; issue #24 phần 7, user 18/12/2026): one
 * button, the others in a "⋯" menu, so a row keeps one line.
 */
export const CashSourceRowActions = ({
  code,
  actions,
  isBusy,
  onAction,
}: ICashSourceRowActionsProps) => {
  const { t } = useTranslation('cashSource');
  const { primary, menu } = splitCashSourceActions(actions);

  return (
    <span className={styles.rowActions}>
      {primary ? <RowButton isBusy={isBusy} item={primary} onAction={onAction} /> : null}
      {menu.length > 0 ? (
        <Menu
          align="end"
          trigger={
            <IconButton aria-label={t('action.more', { code })} size="sm" variant="ghost">
              <MoreHorizontalIcon />
            </IconButton>
          }
        >
          {menu.map((item) => (
            <Fragment key={item.action}>
              {item.action === 'delete' && menu.length > 1 ? <MenuSeparator /> : null}
              <RowMenuItem item={item} onAction={onAction} />
            </Fragment>
          ))}
        </Menu>
      ) : null}
    </span>
  );
};
