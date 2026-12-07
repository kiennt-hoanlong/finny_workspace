import { useEffect, useImperativeHandle, useRef } from 'react';

import { CheckIcon, MinusIcon } from '../../icons';
import { cn } from '../../utils';
import styles from './checkbox.module.css';

import type { ComponentProps } from 'react';

type TCheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  /** "Some rows selected": mirrors the native `indeterminate` property. */
  indeterminate?: boolean;
};

/** Figma "Checkbox" (16px): a native checkbox, so labels, Space and forms work as usual. */
export const Checkbox = ({ className, indeterminate = false, ref, ...props }: TCheckboxProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  // The caller (e.g. react-hook-form) still receives the <input>.
  useImperativeHandle(ref, () => {
    if (!inputRef.current) throw new Error('Checkbox input is not mounted');
    return inputRef.current;
  });

  // `indeterminate` exists only as a DOM property, not as an HTML attribute.
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <span className={cn(styles.root, className)}>
      <input ref={inputRef} className={styles.input} type="checkbox" {...props} />
      <CheckIcon className={styles.check} size={12} />
      <MinusIcon className={styles.minus} size={12} />
    </span>
  );
};
