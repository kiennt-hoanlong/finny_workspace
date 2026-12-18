import { useTranslation } from 'react-i18next';

import { useAccountingOverviewQuery } from '@/features/journal';
import { Checkbox, cn, Select, SelectOption } from '@mindra-ui';

import { formatDayRange } from '../format';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { BookSearchInput } from './book-search-input';
import styles from './general-journal-toolbar.module.css';

/**
 * The search box, the period and "Thiếu tệp" above "Sổ Nhật ký chung" (Figma 738:45410). A period
 * is offered by its days, as the design writes it; the list is every period of the company, newest
 * first. Every change goes back to page 1.
 */
export const GeneralJournalToolbar = () => {
  const { t } = useTranslation('journalBook');
  const [{ q, period, missingAttachment }, setParams] = useGeneralJournalParams();
  const overview = useAccountingOverviewQuery().data;
  const periods = overview?.periods ?? [];
  // Without a period in the address the journal is of the current one.
  const periodId = period ?? overview?.currentPeriodId ?? '';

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
      {periods.length > 0 ? (
        <Select
          aria-label={t('journal.period')}
          className={styles.period}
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
