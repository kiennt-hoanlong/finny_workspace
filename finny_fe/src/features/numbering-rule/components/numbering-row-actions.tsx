import { useTranslation } from 'react-i18next';

import { Button, ChevronDownIcon, IconButton, LockIcon, Menu, MenuItem } from '@mindra-ui';

import styles from './numbering-rule.module.css';

import type { INumberingRowActions } from '../numbering-view';

interface INumberingRowActionsProps {
  /** The name of the row, naming its buttons. */
  name: string;
  isLocked: boolean;
  actions: INumberingRowActions | null;
  onSetup: () => void;
  onChange: () => void;
  onDelete: () => void;
}

/**
 * The end of a rule's line (Figma 681:60726, 1483:58476): the lock of a rule that gave numbers,
 * "Thiết lập" or "Đổi từ ngày", and "Xóa" in the menu of the arrow.
 */
export const NumberingRowActions = ({
  name,
  isLocked,
  actions,
  onSetup,
  onChange,
  onDelete,
}: INumberingRowActionsProps) => {
  const { t } = useTranslation('numberingRule');
  const primary = actions?.primary ?? null;

  return (
    <span className={styles.rowActions}>
      {isLocked ? (
        <LockIcon
          aria-hidden={false}
          aria-label={t('locked')}
          className={styles.lockIcon}
          role="img"
        />
      ) : null}
      {primary ? (
        <Button
          onClick={primary === 'setup' ? onSetup : onChange}
          size="sm"
          type="button"
          variant="link"
        >
          {t(`action.${primary}`)}
        </Button>
      ) : null}
      {actions?.deletable ? (
        <Menu
          align="end"
          trigger={
            <IconButton aria-label={t('action.more', { name })} size="sm" variant="ghost">
              <ChevronDownIcon />
            </IconButton>
          }
        >
          <MenuItem onSelect={onDelete} variant="destructive">
            {t('action.delete')}
          </MenuItem>
        </Menu>
      ) : null}
    </span>
  );
};
