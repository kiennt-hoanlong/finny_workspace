import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { useDraftEntriesParams } from '../use-draft-entries-params';
import { useFiscalYears } from '../use-fiscal-years';
import { BookSearchInput } from './book-search-input';
import styles from './book-toolbar.module.css';

/**
 * The search box and the fiscal year above the tab "Bút toán nháp và đã hủy" (Figma 1475:254875).
 * Every change goes back to page 1.
 */
export const DraftEntriesToolbar = () => {
  const { t } = useTranslation('journalBook');
  const [{ q, year }, setParams] = useDraftEntriesParams();
  const { years, currentYear } = useFiscalYears();

  const handleSearch = (text: string): void => {
    void setParams({ q: text || null, page: null });
  };

  return (
    <div className={styles.toolbar}>
      <BookSearchInput
        className={styles.search}
        label={t('journal.search')}
        onSearch={handleSearch}
        value={q}
      />
      {years.length > 0 ? (
        <Select
          aria-label={t('drafts.year')}
          className={styles.select}
          value={String(year ?? currentYear)}
          onChange={(event) => {
            void setParams({ year: Number(event.target.value), page: null });
          }}
        >
          {years.map((fiscalYear) => (
            <SelectOption key={fiscalYear} value={String(fiscalYear)}>
              {t('drafts.fiscalYear', { year: fiscalYear })}
            </SelectOption>
          ))}
        </Select>
      ) : null}
    </div>
  );
};
