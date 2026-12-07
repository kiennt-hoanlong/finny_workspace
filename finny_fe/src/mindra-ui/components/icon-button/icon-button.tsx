import { cn } from '../../utils';
import { buttonVariants } from '../button';
import { Tooltip } from '../tooltip';
import styles from './icon-button.module.css';

import type { ComponentProps } from 'react';

/** Variants and sizes of the Figma "Icon Button" component set. */
export const ICON_BUTTON_VARIANTS = ['default', 'outline', 'ghost'] as const;
export const ICON_BUTTON_SIZES = ['sm', 'md'] as const;

export type TIconButtonVariant = (typeof ICON_BUTTON_VARIANTS)[number];
export type TIconButtonSize = (typeof ICON_BUTTON_SIZES)[number];

/**
 * The button shows only an icon, so it needs a name: an aria-label, a tooltip, or both (the
 * tooltip then describes the button).
 */
type TIconButtonName =
  { 'aria-label': string; tooltip?: string } | { 'aria-label'?: string; tooltip: string };

type TIconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> &
  TIconButtonName & {
    variant?: TIconButtonVariant;
    size?: TIconButtonSize;
  };

/** Square button that holds a single icon (grid toolbars, row actions). */
export const IconButton = ({
  className,
  variant,
  size = 'md',
  type,
  tooltip,
  ...props
}: TIconButtonProps) => {
  const button = (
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
  if (tooltip === undefined) return button;
  return (
    <Tooltip as={props['aria-label'] ? 'description' : 'label'} content={tooltip}>
      {button}
    </Tooltip>
  );
};
