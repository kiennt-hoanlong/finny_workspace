import { ChevronDownIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './select.module.css';

import type { ComponentProps } from 'react';

/** Native select styled like the Figma "Input" (Figma has no select design yet). */
export const Select = ({ className, ...props }: ComponentProps<'select'>) => (
  <div className={cn(styles.wrapper, className)}>
    <select className={styles.select} {...props} />
    <ChevronDownIcon className={styles.icon} />
  </div>
);

export const SelectOption = ({ className, ...props }: ComponentProps<'option'>) => (
  <option className={cn(styles.option, className)} {...props} />
);
