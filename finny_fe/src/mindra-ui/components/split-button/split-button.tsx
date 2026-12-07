import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './split-button.module.css';

import type { ReactNode } from 'react';

export const SPLIT_BUTTON_VARIANTS = ['default', 'outline'] as const;
export type TSplitButtonVariant = (typeof SPLIT_BUTTON_VARIANTS)[number];

interface ISplitButtonProps {
  /** Label of the main action; may start with an icon. */
  children: ReactNode;
  /** Name of the arrow part, e.g. "Chọn loại phiếu chi". */
  menuLabel: string;
  variant?: TSplitButtonVariant;
  disabled?: boolean;
  /** Whether the caller's menu is open, announced on the arrow. */
  isMenuOpen?: boolean;
  className?: string;
  onClick?: () => void;
  /** Arrow pressed: the caller opens its own menu (Figma has no menu design yet). */
  onMenuClick?: () => void;
}

/** Figma "Split Button": the main part runs the quick action, the arrow asks for the menu. */
export const SplitButton = ({
  children,
  menuLabel,
  variant = 'default',
  disabled,
  isMenuOpen,
  className,
  onClick,
  onMenuClick,
}: ISplitButtonProps) => (
  <div className={cn(styles.root, styles[variant], className)} role="group">
    <button className={styles.main} disabled={disabled} onClick={onClick} type="button">
      {children}
    </button>
    <span aria-hidden="true" className={styles.divider} />
    <button
      aria-expanded={isMenuOpen}
      aria-haspopup="menu"
      aria-label={menuLabel}
      className={styles.more}
      disabled={disabled}
      onClick={onMenuClick}
      type="button"
    >
      <ChevronDownIcon />
    </button>
  </div>
);
