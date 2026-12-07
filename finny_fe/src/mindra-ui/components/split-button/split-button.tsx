import { useRef } from 'react';

import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import { Menu } from '../menu';
import styles from './split-button.module.css';

import type { ReactNode } from 'react';

export const SPLIT_BUTTON_VARIANTS = ['default', 'outline'] as const;
export type TSplitButtonVariant = (typeof SPLIT_BUTTON_VARIANTS)[number];

/** Figma "Menu" property: where the menu opens. */
export const SPLIT_BUTTON_MENU_SIDES = ['down', 'up'] as const;
export type TSplitButtonMenuSide = (typeof SPLIT_BUTTON_MENU_SIDES)[number];

interface ISplitButtonProps {
  /** Label of the main action; may start with an icon. */
  children: ReactNode;
  /** MenuItem / MenuSeparator elements of the arrow's menu, e.g. Figma "Menu / Tạo chứng từ". */
  menu: ReactNode;
  /** Name of the arrow part and of its menu, e.g. "Tạo chứng từ khác". */
  menuLabel: string;
  /** `down` by default; flips when there is no room. */
  menuSide?: TSplitButtonMenuSide;
  variant?: TSplitButtonVariant;
  disabled?: boolean;
  className?: string;
  onClick?: () => void;
}

/**
 * Figma "Split Button": the main part runs the quick action, the arrow opens a menu of other
 * actions, lined up with the right edge of the whole button.
 */
export const SplitButton = ({
  children,
  menu,
  menuLabel,
  menuSide = 'down',
  variant = 'default',
  disabled,
  className,
  onClick,
}: ISplitButtonProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  return (
    <div ref={rootRef} className={cn(styles.root, styles[variant], className)} role="group">
      <button className={styles.main} disabled={disabled} onClick={onClick} type="button">
        {children}
      </button>
      <span aria-hidden="true" className={styles.divider} />
      <Menu
        align="end"
        anchorRef={rootRef}
        side={menuSide === 'up' ? 'top' : 'bottom'}
        trigger={
          <button aria-label={menuLabel} className={styles.more} disabled={disabled} type="button">
            <ChevronDownIcon />
          </button>
        }
      >
        {menu}
      </Menu>
    </div>
  );
};
