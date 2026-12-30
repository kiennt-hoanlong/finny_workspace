import { useTranslation } from 'react-i18next';

import { useAccountingOverviewQuery } from '@/features/journal';
import { Checkbox, cn, Select, SelectOption } from '@mindra-ui';

import { formatDayRange } from '../format';
import { getJournalDays } from '../search-params';
import { useGeneralJournalParams } from '../use-general-journal-params';
import { BookDayFields } from './book-day-fields';
import { BookSearchInput } from './book-search-input';
import styles from './book-toolbar.module.css';
import { BooksVersionSelect } from './books-version-select';
import { GeneralJournalMoreFilters } from './general-journal-more-filters';

import type { EBooksVersion } from '@finny/shared';

/** The value of "Khoảng ngày khác" among the periods, whose values are ids. */
const OTHER_DAYS = 'other-days';

/**
 * The search box, "Version", the days, "Thiếu tệp" and "Bộ lọc khác" above "Sổ Nhật ký chung"
 * (Figma 3424:604283). A period is offered by its days, as the design writes it; the list is every
 * period of the company, newest first, then "Khoảng ngày khác", which no design draws: it brings
 * "Từ ngày" and "Đến ngày", at first the days on screen (UC 4.7 bước 1 and 8). Every change goes
 * back to page 1.
 */
export const GeneralJournalToolbar = () => {
  const { t } = useTranslation('journalBook');
  const [params, setParams] = useGeneralJournalParams();
  const { version, q, period, missingAttachment } = params;
  const overview = useAccountingOverviewQuery().data;
  const periods = overview?.periods ?? [];
  // Without a period in the address the journal is of the current one.
  const periodId = period ?? overview?.currentPeriodId ?? '';
  const shownPeriod = periods.find(({ id }) => id === periodId) ?? periods[0];
  const days = getJournalDays(params);

  const handleSearch = (text: string): void => {
    void setParams({ q: text || null, page: null });
  };
  // The other version may not have the filters of this one: they start over.
  const handleVersionChange = (chosen: EBooksVersion): void => {
    void setParams({ version: chosen, misaState: null, misaLabel: null, page: null });
  };
  const handlePeriodChange = (chosen: string): void => {
    void setParams(
      chosen === OTHER_DAYS
        ? { period: null, from: shownPeriod?.startDate, to: shownPeriod?.endDate, page: null }
        : { period: chosen, from: null, to: null, page: null },
    );
  };

  return (
    <>
      <div className={styles.toolbar}>
        <BookSearchInput
          className={styles.search}
          label={t('journal.search')}
          onSearch={handleSearch}
          value={q}
        />
        <BooksVersionSelect
          className={cn(styles.select, styles.version)}
          onVersionChange={handleVersionChange}
          value={version}
        />
        {periods.length > 0 ? (
          <Select
            aria-label={t('journal.period')}
            className={styles.select}
            onChange={(event) => handlePeriodChange(event.target.value)}
            value={days ? OTHER_DAYS : periodId}
          >
            {periods.map(({ id, startDate, endDate }) => (
              <SelectOption key={id} value={id}>
                {formatDayRange(startDate, endDate)}
              </SelectOption>
            ))}
            <SelectOption value={OTHER_DAYS}>{t('journal.otherDays')}</SelectOption>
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
        <GeneralJournalMoreFilters />
      </div>
      {days ? (
        <div className={styles.days}>
          <BookDayFields
            className={styles.day}
            days={days}
            onChange={(next) => {
              void setParams({ ...next, page: null });
            }}
          />
        </div>
      ) : null}
    </>
  );
};
