import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import styles from './book-toolbar.module.css';

const ALL = '';

interface IFilterChoiceFieldProps<TValue extends string> {
  label: string;
  /** `null` is "Tất cả". */
  value: TValue | null;
  options: readonly { value: TValue; text: string }[];
  onValueChange: (value: TValue | null) => void;
  /** The options are still being read. */
  isLoading?: boolean;
}

/** One box of "Bộ lọc khác" of the journal that chooses among a few: a select, "Tất cả" first. */
export const FilterChoiceField = <TValue extends string>({
  label,
  value,
  options,
  onValueChange,
  isLoading = false,
}: IFilterChoiceFieldProps<TValue>) => {
  const { t } = useTranslation(['journal', 'common']);
  const id = useId();
  const isListed = value === null || options.some((option) => option.value === value);
  const unlistedText = isLoading ? t('common:loading') : t('pickers.filter.unlisted', { label });

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        className={styles.choice}
        id={id}
        value={value ?? ALL}
        onChange={(event) => {
          const chosen = options.find((option) => option.value === event.target.value);
          onValueChange(chosen?.value ?? null);
        }}
      >
        <SelectOption value={ALL}>{t('pickers.filter.all')}</SelectOption>
        {/* The value always has its option: without one the box would say "Tất cả". */}
        {isListed ? null : <SelectOption value={value}>{unlistedText}</SelectOption>}
        {options.map((option) => (
          <SelectOption key={option.value} value={option.value}>
            {option.text}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};
