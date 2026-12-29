import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useAccountingOverviewQuery } from '@/features/journal';
import { Checkbox, cn, Select, SelectOption } from '@mindra-ui';

import { formatDayRange } from '../format';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { BookSearchInput } from './book-search-input';
import styles from './book-toolbar.module.css';
import { BooksVersionSelect } from './books-version-select';
import { GeneralJournalMoreFilters } from './general-journal-more-filters';

/**
 * "Version", the search box, the period and "Thiếu tệp" above "Sổ Nhật ký chung" (Figma 738:45410,
 * 1680:304636), and "Bộ lọc khác" in the MISA version. A period is offered by its days, as the
 * design writes it; the list is every period of the company, newest first. Every change goes back
 * to page 1.
 */
export const GeneralJournalToolbar = () => {
  const { t } = useTranslation('journalBook');
  const [{ version, q, period, missingAttachment }, setParams] = useGeneralJournalParams();
  const overview = useAccountingOverviewQuery().data;
  const periods = overview?.periods ?? [];
  // Without a period in the address the journal is of the current one.
  const periodId = period ?? overview?.currentPeriodId ?? '';

  const handleSearch = (text: string): void => {
    void setParams({ q: text || null, page: null });
  };
  // The other version may not have the filters of this one: they start over.
  const handleVersionChange = (chosen: EBooksVersion): void => {
    void setParams({ version: chosen, misaState: null, misaLabel: null, page: null });
  };

  return (
    <div className={styles.toolbar}>
      <BooksVersionSelect
        className={cn(styles.select, styles.version)}
        onVersionChange={handleVersionChange}
        value={version}
      />
      <BookSearchInput
        className={styles.search}
        label={t('journal.search')}
        onSearch={handleSearch}
        value={q}
      />
      {periods.length > 0 ? (
        <Select
          aria-label={t('journal.period')}
          className={styles.select}
          value={periodId}
          onChange={(event) => {
            void setParams({ period: event.target.value, page: null });
          }}
        >
          {periods.map(({ id, startDate, endDate }) => (
            <SelectOption key={id} value={id}>
              {formatDayRange(startDate, endDate)}
            </SelectOption>
          ))}
        </Select>
      ) : null}
      {version === EBooksVersion.Misa ? <GeneralJournalMoreFilters /> : null}
      <label className={cn(styles.mark, 'mindra-text-sm-medium')}>
        <Checkbox
          checked={missingAttachment}
          onChange={(event) => {
            void setParams({ missingAttachment: event.target.checked || null, page: null });
          }}
        />
        {t('journal.missingAttachment')}
      </label>
    </div>
  );
};
