import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { useDraftEntriesParams } from '../use-draft-entries-params';
import { useFiscalYears } from '../use-fiscal-years';
import { BookSearchInput } from './book-search-input';
import styles from './book-toolbar.module.css';
import { DraftEntriesMoreFilters } from './draft-entries-more-filters';

/**
 * The search box, the fiscal year and "Bộ lọc khác" above the tab "Bút toán nháp và đã hủy" (Figma 1475:254875).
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
            // FIN-13 4.7 bước 10: "Kỳ" back to "Tất cả", "Trạng thái" kept.
            void setParams({ year: Number(event.target.value), period: null, page: null });
          }}
        >
          {years.map((fiscalYear) => (
            <SelectOption key={fiscalYear} value={String(fiscalYear)}>
              {t('drafts.fiscalYear', { year: fiscalYear })}
            </SelectOption>
          ))}
        </Select>
      ) : null}
      <DraftEntriesMoreFilters year={year ?? currentYear} />
    </div>
  );
};
