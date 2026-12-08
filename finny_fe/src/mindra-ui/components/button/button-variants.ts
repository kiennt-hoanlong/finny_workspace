import { cn } from '../../utils';
import styles from './button.module.css';

/** Variants and sizes of the Figma "Button" component set. */
export const BUTTON_VARIANTS = [
  'default',
  'secondary',
  'outline',
  'ghost',
  'destructive',
  'link',
] as const;
export const BUTTON_SIZES = ['sm', 'md', 'lg'] as const;

export type TButtonVariant = (typeof BUTTON_VARIANTS)[number];
export type TButtonSize = (typeof BUTTON_SIZES)[number];

interface IButtonVariantsOptions {
  variant?: TButtonVariant;
  size?: TButtonSize;
  className?: string;
}

/** Class names of a button, also used by links that look like buttons. */
export const buttonVariants = ({
  variant = 'default',
  size = 'md',
  className,
}: IButtonVariantsOptions = {}): string =>
  cn(styles.button, styles[variant], styles[size], className);
