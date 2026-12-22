import { useEffect, useState } from 'react';

import { EExpenseItemStatus, EExpenseNature } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Input, SearchIcon, Select, SelectOption } from '@mindra-ui';

import { ALL_CHOICE, DEDUCTIBLE_CHOICES } from '../config';
import { pickChoice } from '../expense-item-view';
import styles from './expense-item.module.css';

import type { ReactNode } from 'react';

import type { IExpenseFilter } from '../expense-item-view';

const STATUS_CHOICES = [ALL_CHOICE, ...Object.values(EExpenseItemStatus)] as const;
const NATURE_CHOICES = [ALL_CHOICE, ...Object.values(EExpenseNature)] as const;

/** How long typing pauses before the search reaches the URL. */
const SEARCH_DEBOUNCE_MS = 300;

interface IExpenseItemFiltersProps {
  filter: IExpenseFilter;
  onChange: (next: Partial<IExpenseFilter>) => void;
  /** The buttons at the end of the bar. */
  children: ReactNode;
}

/**
 * Search and filters of the tree (4.8 bước 1): status, nature, deductible. The search box shows
 * the text at once; the URL follows when typing pauses, or when the box is left.
 */
export const ExpenseItemFilters = ({ filter, onChange, children }: IExpenseItemFiltersProps) => {
  const { t } = useTranslation('expenseItem');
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
        <FieldLabel htmlFor="expense-filter-status">{t('filter.status')}</FieldLabel>
        <Select
          className={styles.select}
          id="expense-filter-status"
          value={filter.status}
          onChange={(event) =>
            onChange({ status: pickChoice(STATUS_CHOICES, event.target.value, ALL_CHOICE) })
          }
        >
          <SelectOption value={ALL_CHOICE}>{t('filter.all')}</SelectOption>
          {Object.values(EExpenseItemStatus).map((status) => (
            <SelectOption key={status} value={status}>
              {t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="expense-filter-nature">{t('filter.nature')}</FieldLabel>
        <Select
          className={styles.select}
          id="expense-filter-nature"
          value={filter.nature}
          onChange={(event) =>
            onChange({ nature: pickChoice(NATURE_CHOICES, event.target.value, ALL_CHOICE) })
          }
        >
          <SelectOption value={ALL_CHOICE}>{t('filter.all')}</SelectOption>
          {Object.values(EExpenseNature).map((nature) => (
            <SelectOption key={nature} value={nature}>
              {t(`nature.${nature}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="expense-filter-deductible">{t('filter.deductible')}</FieldLabel>
        <Select
          className={styles.select}
          id="expense-filter-deductible"
          value={filter.deductible}
          onChange={(event) =>
            onChange({ deductible: pickChoice(DEDUCTIBLE_CHOICES, event.target.value, 'all') })
          }
        >
          {DEDUCTIBLE_CHOICES.map((choice) => (
            <SelectOption key={choice} value={choice}>
              {choice === 'all' ? t('filter.all') : t(choice)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <div className={styles.actions}>{children}</div>
    </div>
  );
};
