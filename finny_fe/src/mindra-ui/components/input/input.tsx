import { cn } from '../../utils';
import styles from './input.module.css';

import type { ComponentProps } from 'react';

/** Figma "Input": states Default / Focus / Error (`aria-invalid`) / Disabled. */
export const Input = ({ className, ...props }: ComponentProps<'input'>) => (
  <input className={cn(styles.input, className)} {...props} />
);
