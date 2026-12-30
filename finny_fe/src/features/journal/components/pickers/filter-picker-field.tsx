import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';
import { cn, Field, FieldLabel, Lookup } from '@mindra-ui';

import { formatCodeAndName } from './picker-lookup';
import styles from './picker.module.css';

import type { ComponentProps } from 'react';

import type { ILookupOption } from '@mindra-ui';

/** The value of "Tất cả": every other row has an id. */
const ALL = 'all';

const formatSelected = (option: ILookupOption): string =>
  option.code ? formatCodeAndName(option) : option.name;

interface IFilterPickerFieldProps extends Pick<
  ComponentProps<typeof Lookup>,
  'className' | 'filterOption' | 'maxLength' | 'onOpenChange' | 'onQueryChange'
> {
  /** What it narrows by, such as "Phòng ban". */
  label: string;
  /** The id of the row chosen; `null` is "Tất cả". */
  value: string | null;
  onValueChange: (value: string | null) => void;
  options: readonly ILookupOption[];
  isLoading: boolean;
  /** The row of `value` is still being read, apart from the list. The list itself by default. */
  isValueLoading?: boolean;
  /** Why the list could not be read. */
  error: Error | null;
}

/**
 * One box of "Bộ lọc khác" of the books (Figma 3424:604294, 3424:604285): a list to search by code
 * or name, "Tất cả" on top, which is also what emptying the text gives.
 */
export const FilterPickerField = ({
  label,
  value,
  onValueChange,
  options,
  isLoading,
  isValueLoading = isLoading,
  error,
  onQueryChange,
  className,
  ...props
}: IFilterPickerFieldProps) => {
  const { t } = useTranslation('journal');
  const id = useId();
  const all: ILookupOption = { value: ALL, code: '', name: t('pickers.filter.all') };
  const unknownText = isValueLoading
    ? t('common:loading')
    : t('pickers.filter.unlisted', { label });
  // The value always has its row: without one the box would say "Tất cả" over narrowed books.
  const unknown: ILookupOption[] =
    value === null || options.some((option) => option.value === value)
      ? []
      : [{ value, code: '', name: unknownText }];

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Lookup
        className={cn(styles.picker, className)}
        codeLabel={t('pickers.filter.code')}
        emptyText={t(error ? getErrorTextKey(error) : 'list.noMatch', { ns: 'common' })}
        formatSelected={formatSelected}
        id={id}
        isLoading={isLoading}
        loadingText={t('common:loading')}
        nameLabel={t('pickers.filter.name')}
        onValueChange={(next) => onValueChange(next === ALL ? null : next)}
        options={[all, ...unknown, ...options]}
        placeholder={all.name}
        value={value}
        onQueryChange={(text) => {
          onQueryChange?.(text);
          if (text === '' && value !== null) onValueChange(null);
        }}
        {...props}
      />
    </Field>
  );
};
