import { useEffect, useState } from 'react';

import { MISA_ACCOUNT_QUERY_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { FieldLabel, LimitedInput, SearchIcon, Select, SelectOption } from '@mindra-ui';

import { MISA_ACCOUNT_FILTERS } from '../config';
import styles from './misa-account.module.css';

import type { EMisaAccountFilter, IMisaAccountListFilter } from '@finny/shared';
import type { ReactNode } from 'react';

/** How long typing pauses before the search reaches the URL. */
const SEARCH_DEBOUNCE_MS = 300;

const isFilter = (value: string): value is EMisaAccountFilter =>
  (MISA_ACCOUNT_FILTERS as readonly string[]).includes(value);

interface IMisaAccountFiltersProps {
  filter: Required<IMisaAccountListFilter>;
  onChange: (next: Partial<IMisaAccountListFilter>) => void;
  /** The button at the end of the row. */
  children?: ReactNode;
}

/**
 * Search and filter of the list (bước 2). The box shows the text at once; the URL follows when
 * typing pauses, or when the box is left.
 */
export const MisaAccountFilters = ({ filter, onChange, children }: IMisaAccountFiltersProps) => {
  const { t } = useTranslation('misaAccount');
  const { t: tCommon } = useTranslation('common');
  const [text, setText] = useState(filter.q);
  const [shownSearch, setShownSearch] = useState(filter.q);

  if (filter.q !== shownSearch) {
    setShownSearch(filter.q);
    setText(filter.q);
  }

  useEffect(() => {
    if (text === filter.q) return undefined;
    const timer = window.setTimeout(() => onChange({ q: text }), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, filter.q, onChange]);

  return (
    <div className={styles.filters}>
      <span className={styles.search}>
        <SearchIcon aria-hidden="true" className={styles.searchIcon} />
        <LimitedInput
          aria-label={t('filter.search')}
          className={styles.searchInput}
          maxLength={MISA_ACCOUNT_QUERY_MAX_LENGTH}
          onChange={(event) => setText(event.target.value)}
          placeholder={t('filter.search')}
          type="search"
          value={text}
          cutNote={tCommon('input.cut', {
            field: t('filter.searchField'),
            max: MISA_ACCOUNT_QUERY_MAX_LENGTH,
          })}
          onBlur={() => {
            if (text !== filter.q) onChange({ q: text });
          }}
        />
      </span>
      <span className={styles.filter}>
        <FieldLabel htmlFor="misa-account-show">{t('filter.show')}</FieldLabel>
        <Select
          id="misa-account-show"
          value={filter.show}
          onChange={(event) => {
            const { value } = event.target;
            if (isFilter(value)) onChange({ show: value });
          }}
        >
          {MISA_ACCOUNT_FILTERS.map((show) => (
            <SelectOption key={show} value={show}>
              {t(`filter.${show}`)}
            </SelectOption>
          ))}
        </Select>
      </span>
      <div className={styles.actions}>{children}</div>
    </div>
  );
};
