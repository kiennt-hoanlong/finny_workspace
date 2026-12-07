import { cn } from '../../utils';
import styles from './skeleton.module.css';

import type { ComponentProps } from 'react';

/** Placeholder block shown while content loads (Figma has no skeleton design yet). */
export const Skeleton = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn(styles.skeleton, className)} {...props} />
);
