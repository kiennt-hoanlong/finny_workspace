import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useDebouncedValue } from '@/lib';

import { useBookEmployeeQuery, useBookEmployeesQuery } from '../../hooks';

import type { IEmployeeLookup } from '@finny/shared';

import type { ILookupOption, TLookupFilter } from '@mindra-ui';

/** The search waits for a pause in the typing. */
const SEARCH_DELAY_MS = 300;

export interface IEmployeeOptions {
  options: ILookupOption[];
  /** The server did the search: every row it answered shows, whatever is typed. */
  isListed: TLookupFilter;
  isLoading: boolean;
  /** The employee chosen is still being read. */
  isValueLoading: boolean;
  error: Error | null;
  /** What is typed in the field; `''` once its list closes. */
  setText: (text: string) => void;
  /** Remembers the row of the list with this id as the choice. */
  take: (id: string | null) => void;
}

/**
 * The employees a filter of the books offers (UC 4.7 bước 4): the first of the company by code,
 * then those the server finds once typing pauses, a resigned one saying so. The employee chosen
 * stays an option whatever is searched, since the field shows their code and name: it is the row
 * taken here, else read by its id, all that an address keeps.
 */
export const useEmployeeOptions = (value: string | null): IEmployeeOptions => {
  const { t } = useTranslation('journal');
  const [text, setText] = useState('');
  // The row the user took, as it was then: the list moves on with each search.
  const [taken, setTaken] = useState<IEmployeeLookup | null>(null);
  const query = text.trim();
  const debounced = useDebouncedValue(query, SEARCH_DELAY_MS);
  const search = useBookEmployeesQuery(debounced);
  const results = search.data ?? [];
  // Rows of an earlier search do not answer what is typed now.
  const isLoading = search.isPending || search.isPlaceholderData || query !== debounced;

  const candidates: (IEmployeeLookup | null)[] = [taken, ...results];
  const known = candidates.find((employee) => employee?.id === value) ?? null;
  const read = useBookEmployeeQuery(known === null ? value : null);
  const chosen = value === null ? null : (known ?? read.data?.[0] ?? null);

  const resultIds = new Set(results.map(({ id }) => id));
  const listed = chosen === null || resultIds.has(chosen.id) ? results : [...results, chosen];
  // While loading the employee chosen is the only option: Enter cannot take a row hidden behind
  // "Đang tải…".
  const offered = isLoading ? listed.filter(({ id }) => id === value) : listed;

  return {
    options: offered.map(({ id, code, name, isResigned }) => ({
      value: id,
      code,
      name: isResigned ? t('pickers.filter.resigned', { name }) : name,
    })),
    isListed: (option) => !isLoading && resultIds.has(option.value),
    isLoading,
    isValueLoading: read.isLoading,
    error: search.error,
    setText,
    take: (id) => {
      const employee = results.find((row) => row.id === id);
      if (employee) setTaken(employee);
    },
  };
};
