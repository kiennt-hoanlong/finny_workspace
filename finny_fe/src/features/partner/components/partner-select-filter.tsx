import { useId } from 'react';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './partner-list-toolbar.module.css';

import type { ChangeEvent } from 'react';

interface IPartnerSelectFilterProps<TChoice extends string> {
  label: string;
  /** Every choice in the order it is offered, "Tất cả" included. */
  choices: readonly TChoice[];
  value: TChoice;
  getText: (choice: TChoice) => string;
  onChoose: (choice: TChoice) => void;
}

/** A filter of the partner list that keeps one of a few set values, its name above the box. */
export const PartnerSelectFilter = <TChoice extends string>({
  label,
  choices,
  value,
  getText,
  onChoose,
}: IPartnerSelectFilterProps<TChoice>) => {
  const id = useId();

  const handleChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const chosen = choices.find((choice) => choice === event.target.value);
    if (chosen !== undefined) onChoose(chosen);
  };

  return (
    <Field className={styles.filter}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select className={styles.select} id={id} onChange={handleChange} value={value}>
        {choices.map((choice) => (
          <SelectOption key={choice} value={choice}>
            {getText(choice)}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};
