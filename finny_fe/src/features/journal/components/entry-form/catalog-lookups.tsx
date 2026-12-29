import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useDebouncedValue } from '@/lib';
import { Lookup } from '@mindra-ui';

import { useEmployeeLookupQuery } from '../../hooks';
import { keepEnterInOpenList } from '../pickers/picker-lookup';

import type { ICodedRef } from '@finny/shared';

import type { ILookupOption } from '@mindra-ui';

/** How long the search of the employees waits after the last key. */
const SEARCH_DELAY_MS = 300;

interface ICatalogLookupProps {
  /** Its name for screen readers, when no label points at it. */
  label: string;
  id?: string;
  value: ICodedRef | null;
  onChange: (value: ICodedRef | null) => void;
  options: ILookupOption[];
  isLoading?: boolean;
  /** Told what is typed, for a list the server searches; the list then shows every row it gets. */
  onSearch?: (text: string) => void;
  /** Told when a row is taken: a cell of the table closes then. */
  onChosen?: () => void;
  isInvalid?: boolean;
  /** The id of the sentence under the box. */
  describedBy?: string;
  className?: string;
}

/**
 * Chooses a row of a short catalogue by code or name; emptying the text clears it. What was chosen
 * stays in the list once it is offered no more, so the field still shows it.
 */
export const CatalogLookup = ({
  label,
  id,
  value,
  onChange,
  options,
  isLoading = false,
  onSearch,
  onChosen,
  isInvalid = false,
  describedBy,
  className,
}: ICatalogLookupProps) => {
  const { t } = useTranslation(['journal', 'common']);
  const isOffered = value === null || options.some((option) => option.value === value.id);
  const own = isOffered ? [] : [{ value: value.id, code: value.code, name: value.name }];
  return (
    <Lookup
      aria-describedby={describedBy}
      aria-invalid={isInvalid || undefined}
      aria-label={id ? undefined : label}
      className={className}
      codeLabel={t('entryForm.lines.code')}
      emptyText={t('entryForm.lines.emptyLookup')}
      filterOption={onSearch ? () => true : undefined}
      id={id}
      isLoading={isLoading}
      loadingText={t('common:loading')}
      nameLabel={t('entryForm.lines.name')}
      onKeyDown={keepEnterInOpenList}
      options={[...own, ...options]}
      value={value?.id ?? null}
      onQueryChange={(text) => {
        onSearch?.(text);
        if (text === '' && value !== null) onChange(null);
      }}
      onValueChange={(_id, option) => {
        if (option) onChange({ id: option.value, code: option.code, name: option.name });
        onChosen?.();
      }}
    />
  );
};

type TEmployeeLookupProps = Omit<ICatalogLookupProps, 'options' | 'isLoading' | 'onSearch'>;

/** The employees of the company, searched by the server; a resigned one says so. */
export const EmployeeLookup = ({ value, onChange, ...props }: TEmployeeLookupProps) => {
  const { t } = useTranslation('journal');
  const [text, setText] = useState('');
  const { data = [], isFetching } = useEmployeeLookupQuery(
    useDebouncedValue(text, SEARCH_DELAY_MS),
  );
  const found = data.map(({ id, code, name, isResigned }) => ({
    value: id,
    code,
    name: isResigned ? t('entryForm.lines.resigned', { name }) : name,
  }));
  const isSearching = isFetching && data.length === 0;

  // The name kept is the employee's own, without "(Đã nghỉ việc)".
  const handleChange = (next: ICodedRef | null): void => {
    const employee = data.find(({ id }) => id === next?.id);
    onChange(employee ? { id: employee.id, code: employee.code, name: employee.name } : next);
  };

  return (
    <CatalogLookup
      {...props}
      isLoading={isSearching}
      onChange={handleChange}
      onSearch={setText}
      options={found}
      value={value}
    />
  );
};
