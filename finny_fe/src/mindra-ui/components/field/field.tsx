import { cn } from '../../utils';
import styles from './field.module.css';

import type { ComponentProps } from 'react';

/** Stacks several fields of a form. */
export const FieldGroup = ({ className, ...props }: ComponentProps<'div'>) => (
  <div className={cn(styles.group, className)} {...props} />
);

/** `horizontal`: label in a 120px column on the left, as in voucher forms. */
export type TFieldOrientation = 'vertical' | 'horizontal';

type TFieldProps = ComponentProps<'div'> & { orientation?: TFieldOrientation };

/** Figma "Field": label and control, with the error message under the control. */
export const Field = ({ className, orientation = 'vertical', ...props }: TFieldProps) => (
  <div className={cn(styles.field, styles[orientation], className)} role="group" {...props} />
);

export const FieldLabel = ({ className, ...props }: ComponentProps<'label'>) => (
  // The control is associated by the caller through `htmlFor`.
  // eslint-disable-next-line jsx-a11y/label-has-associated-control
  <label className={cn(styles.label, className)} {...props} />
);

/** Error message of the field; renders nothing without a message. */
export const FieldError = ({ className, children, ...props }: ComponentProps<'div'>) =>
  children ? (
    <div className={cn(styles.error, className)} role="alert" {...props}>
      {children}
    </div>
  ) : null;
