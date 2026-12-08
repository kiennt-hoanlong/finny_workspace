import { cn } from '../../utils';
import styles from './switch.module.css';

import type { ComponentProps } from 'react';

type TSwitchProps = Omit<ComponentProps<'input'>, 'type' | 'role'>;

/** Figma "Switch": a native checkbox with the switch role, drawn as a track and a thumb. */
export const Switch = ({ className, ...props }: TSwitchProps) => (
  <span className={cn(styles.root, className)}>
    <input className={styles.input} role="switch" type="checkbox" {...props} />
    <span aria-hidden="true" className={styles.track}>
      <span className={styles.thumb} />
    </span>
  </span>
);
