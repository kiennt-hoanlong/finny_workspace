import { Field, FieldLabel, Input } from '@mindra-ui';

import styles from './project.module.css';

interface IReadOnlyFieldProps {
  id: string;
  label: string;
  value: string;
}

/** A field shown, never typed in (Bảng 4.15b dòng 1, 2, 6, 7). */
export const ReadOnlyField = ({ id, label, value }: IReadOnlyFieldProps) => (
  <Field>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input readOnly className={styles.readOnly} id={id} title={value} value={value} />
  </Field>
);
