import { useEffect, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Input, SearchIcon, Select, SelectOption } from '@mindra-ui';

import { ALL_CHOICE } from '../config';
import { PROJECT_STATUS_FILTERS } from '../search-params';
import styles from './project.module.css';

import type { IProjectCustomer } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IProjectFilter } from '../project-view';
import type { TProjectStatusFilter } from '../search-params';

/** How long typing pauses before the search reaches the URL. */
const SEARCH_DEBOUNCE_MS = 300;

const isStatusFilter = (value: string): value is TProjectStatusFilter =>
  (PROJECT_STATUS_FILTERS as readonly string[]).includes(value);

interface IProjectFiltersProps {
  filter: IProjectFilter;
  customers: IProjectCustomer[];
  onChange: (next: Partial<IProjectFilter>) => void;
  /** The buttons at the end of the row (Figma 1481:48884). */
  children?: ReactNode;
}

/**
 * Search and filters of the list (UC 4.15 bước 1): "Trạng thái" (Đang thực hiện by default) and
 * "Khách hàng". The search box shows the text at once; the URL follows when typing pauses.
 */
export const ProjectFilters = ({ filter, customers, onChange, children }: IProjectFiltersProps) => {
  const { t } = useTranslation('project');
  const [text, setText] = useState(filter.search);
  const [shownSearch, setShownSearch] = useState(filter.search);

  if (filter.search !== shownSearch) {
    setShownSearch(filter.search);
    setText(filter.search);
  }

  useEffect(() => {
    if (text === filter.search) return undefined;
    const timer = window.setTimeout(() => onChange({ search: text }), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, filter.search, onChange]);

  return (
    <div className={styles.filters}>
      <span className={styles.search}>
        <SearchIcon aria-hidden="true" className={styles.searchIcon} />
        <Input
          aria-label={t('filter.search')}
          className={styles.searchInput}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('filter.search')}
          type="search"
          value={text}
          onBlur={() => {
            if (text !== filter.search) onChange({ search: text });
          }}
        />
      </span>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="project-filter-status">{t('filter.status')}</FieldLabel>
        <Select
          className={styles.select}
          id="project-filter-status"
          value={filter.status}
          onChange={(event) => {
            const { value } = event.target;
            if (isStatusFilter(value)) onChange({ status: value });
          }}
        >
          {PROJECT_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {status === ALL_CHOICE ? t('filter.all') : t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="project-filter-customer">{t('filter.customer')}</FieldLabel>
        <Select
          className={styles.select}
          id="project-filter-customer"
          onChange={(event) => onChange({ customer: event.target.value })}
          value={filter.customer}
        >
          <SelectOption value={ALL_CHOICE}>{t('filter.all')}</SelectOption>
          {customers.map((customer) => (
            <SelectOption key={customer.id} value={customer.id}>
              {customer.name}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <div className={styles.actions}>{children}</div>
    </div>
  );
};
