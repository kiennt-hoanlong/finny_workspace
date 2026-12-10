import { Checkbox, cn } from '@mindra-ui';

import styles from './partner-form.module.css';

import type { ComponentProps } from 'react';

type TPartnerCheckFieldProps = Omit<ComponentProps<typeof Checkbox>, 'id'> & {
  /** Id of the checkbox, which the label names. */
  id: string;
  label: string;
};

/** One checkbox of the partner form with its label, e.g. "Là khách hàng" (design 4.2). */
export const PartnerCheckField = ({ id, label, ...checkboxProps }: TPartnerCheckFieldProps) => (
  <label className={cn(styles.check, 'mindra-text-sm-regular')} htmlFor={id}>
    <Checkbox id={id} {...checkboxProps} />
    {label}
  </label>
);
