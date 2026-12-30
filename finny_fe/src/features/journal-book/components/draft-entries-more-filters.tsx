import { useId } from 'react';

import { OFF_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth } from '@/features/journal';
import { Button, Field, FieldLabel, Popover, Select, SelectOption } from '@mindra-ui';

import { useDraftEntriesParams } from '../use-draft-entries-params';
import { useFiscalYears } from '../use-fiscal-years';
import styles from './book-toolbar.module.css';

/**
 * "Bộ lọc khác" of the tab "Bút toán nháp và đã hủy" (FIN-13 4.7 bước 10; Figma 1475:254875 draws
 * the button, not its panel): "Kỳ", one period of the fiscal year chosen or every period, and
 * "Trạng thái", "Nháp", "Đã hủy" or both. Both are in the address, which the link of FIN-02 4.4 3b
 * fills. Every change goes back to page 1.
 */
export const DraftEntriesMoreFilters = ({ year }: { year: number }) => {
  const { t } = useTranslation('journalBook');
  const periodId = useId();
  const statusId = useId();
  const [{ period, status }, setParams] = useDraftEntriesParams();
  const periods = useFiscalYears().periods.filter(({ fiscalYear }) => fiscalYear === year);

  return (
    <Popover
      isScrollable
      className={styles.morePanel}
      label={t('drafts.moreFilters')}
      trigger={
        <Button type="button" variant="outline">
          {t('drafts.moreFilters')}
        </Button>
      }
    >
      <Field>
        <FieldLabel htmlFor={periodId}>{t('drafts.period')}</FieldLabel>
        <Select
          className={styles.choice}
          id={periodId}
          value={period ?? ''}
          onChange={(event) => {
            void setParams({ period: event.target.value || null, page: null });
          }}
        >
          <SelectOption value="">{t('drafts.all')}</SelectOption>
          {periods.map(({ id, startDate }) => (
            <SelectOption key={id} value={id}>
              {formatMonth(startDate)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={statusId}>{t('drafts.status')}</FieldLabel>
        <Select
          className={styles.choice}
          id={statusId}
          value={status ?? ''}
          onChange={(event) => {
            const chosen = OFF_BOOK_ENTRY_STATUSES.find((each) => each === event.target.value);
            void setParams({ status: chosen ?? null, page: null });
          }}
        >
          <SelectOption value="">{t('drafts.all')}</SelectOption>
          {OFF_BOOK_ENTRY_STATUSES.map((each) => (
            <SelectOption key={each} value={each}>
              {t(`status.${each}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </Popover>
  );
};
