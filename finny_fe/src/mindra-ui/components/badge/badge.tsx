import { cn } from '../../utils';
import styles from './badge.module.css';

import type { ComponentProps } from 'react';

/** Variants of the Figma "Badge" component set. */
export const BADGE_VARIANTS = [
  'default',
  'secondary',
  'outline',
  'destructive',
  'success',
  'warning',
  'info',
] as const;

export type TBadgeVariant = (typeof BADGE_VARIANTS)[number];

type TBadgeProps = ComponentProps<'span'> & { variant?: TBadgeVariant };

/** Status label, e.g. "Đã ghi sổ" = success, "Chưa ghi sổ" = secondary. */
export const Badge = ({ className, variant = 'default', ...props }: TBadgeProps) => (
  <span className={cn(styles.badge, styles[variant], className)} {...props} />
);
