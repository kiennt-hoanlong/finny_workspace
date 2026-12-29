import { use, useId } from 'react';

import { CheckIcon } from '../../icons';
import { cn } from '../../utils';
import { MenuContext } from './menu-context';
import styles from './menu.module.css';

import type { ReactNode } from 'react';

/** Variants of the Figma "Menu Item" component set. */
export const MENU_ITEM_VARIANTS = ['default', 'destructive'] as const;
export type TMenuItemVariant = (typeof MENU_ITEM_VARIANTS)[number];

/** Plain action, or a choice: `checkbox` (on/off) or `radio` (one of several), with a check. */
type TMenuItemChoice =
  { type?: undefined; checked?: undefined } | { type: 'checkbox' | 'radio'; checked: boolean };

type TMenuItemProps = TMenuItemChoice & {
  children: ReactNode;
  /** 16px icon before the label. */
  icon?: ReactNode;
  variant?: TMenuItemVariant;
  disabled?: boolean;
  /** Dimmed and doing nothing, as when disabled, but within reach of the keys: it says why. */
  isHeld?: boolean;
  /** Runs after the menu has closed, so a dialog it opens keeps the focus. */
  onSelect?: () => void;
};

/** Figma "Menu Item": one row of a Menu. */
export const MenuItem = ({
  children,
  icon,
  variant = 'default',
  disabled,
  isHeld,
  onSelect,
  type,
  checked,
}: TMenuItemProps) => {
  const menu = use(MenuContext);
  return (
    <button
      aria-checked={type ? checked : undefined}
      aria-disabled={isHeld}
      className={cn(styles.item, styles[variant])}
      disabled={disabled}
      onPointerMove={(event) => event.currentTarget.focus()}
      role={type ? `menuitem${type}` : 'menuitem'}
      tabIndex={-1}
      type="button"
      onClick={() => {
        if (isHeld) return;
        menu?.close();
        onSelect?.();
      }}
    >
      {icon}
      <span className={styles.label}>{children}</span>
      {checked ? <CheckIcon className={styles.check} /> : null}
    </button>
  );
};

/** Line between groups of items. */
export const MenuSeparator = () => <div className={styles.separator} role="separator" />;

/** Items under a visible label, e.g. "Đơn vị kế toán"; screen readers name the group by it. */
export const MenuGroup = ({ label, children }: { label: string; children: ReactNode }) => {
  const labelId = useId();
  return (
    <div aria-labelledby={labelId} role="group">
      <div className={styles.groupLabel} id={labelId} role="presentation">
        {label}
      </div>
      {children}
    </div>
  );
};

/** Free content at the top of a menu that is not an item, e.g. the account profile. */
export const MenuHeader = ({ children }: { children: ReactNode }) => (
  <div className={styles.header} role="presentation">
    {children}
  </div>
);
