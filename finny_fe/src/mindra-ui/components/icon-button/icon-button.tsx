import { cn } from '../../utils';
import { buttonVariants } from '../button';
import styles from './icon-button.module.css';

import type { ComponentProps } from 'react';

/** Variants and sizes of the Figma "Icon Button" component set. */
export const ICON_BUTTON_VARIANTS = ['default', 'outline', 'ghost'] as const;
export const ICON_BUTTON_SIZES = ['sm', 'md'] as const;

export type TIconButtonVariant = (typeof ICON_BUTTON_VARIANTS)[number];
export type TIconButtonSize = (typeof ICON_BUTTON_SIZES)[number];

type TIconButtonProps = ComponentProps<'button'> & {
  /** Required: the button shows only an icon, so this is its only name. */
  'aria-label': string;
  variant?: TIconButtonVariant;
  size?: TIconButtonSize;
};

/** Square button that holds a single icon (grid toolbars, row actions). */
export const IconButton = ({
  className,
  variant,
  size = 'md',
  type,
  ...props
}: TIconButtonProps) => (
  <button
    type={type === 'submit' ? 'submit' : 'button'}
    className={buttonVariants({
      variant,
      size,
      className: cn(styles.iconButton, styles[size], className),
    })}
    {...props}
  />
);
