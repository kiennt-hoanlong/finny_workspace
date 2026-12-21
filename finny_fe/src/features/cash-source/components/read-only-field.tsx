import { Field, FieldLabel, Input } from '@mindra-ui';

import styles from './cash-source.module.css';

interface IReadOnlyFieldProps {
  id: string;
  label: string;
  value: string;
  className?: string;
}

/** A field shown, never changed: locked by a rule (Sửa 1a, issue #20) or by the flow. */
export const ReadOnlyField = ({ id, label, value, className }: IReadOnlyFieldProps) => (
  <Field className={className}>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input readOnly className={styles.readOnly} id={id} value={value} />
  </Field>
);
