import { Field, FieldLabel, Input } from '@mindra-ui';

import styles from './profile.module.css';

interface IProfileReadOnlyFieldProps {
  id: string;
  label: string;
  value: string;
}

/** A field of the account block that only shows its value (Figma 673:109233). */
export const ProfileReadOnlyField = ({ id, label, value }: IProfileReadOnlyFieldProps) => (
  <Field>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Input readOnly className={styles.readOnly} id={id} value={value} />
  </Field>
);
