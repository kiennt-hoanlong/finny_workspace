import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import {
  Button,
  ChevronDownIcon,
  cn,
  DayFilterBox,
  formatIsoAsVnDate,
  Popover,
  useDayFilter,
} from '@mindra-ui';

import { usePartnerListParams } from '../use-partner-list';
import styles from './partner-created-filter.module.css';

import type { TFunction } from 'i18next';

/** "01/01/2027 – 31/01/2027", one end of the range, or every day. */
const getCreatedText = (
  from: string | null,
  to: string | null,
  t: TFunction<['partner', 'common']>,
): string => {
  if (from && to)
    return t('list.filter.createdRange', {
      from: formatIsoAsVnDate(from),
      to: formatIsoAsVnDate(to),
    });
  if (from) return t('list.filter.createdSince', { from: formatIsoAsVnDate(from) });
  if (to) return t('list.filter.createdUntil', { to: formatIsoAsVnDate(to) });
  return t('list.filter.all');
};

/**
 * "Ngày tạo" of design 4.1 step 2: the partners created from one day to another (UC 4.1 step
 * 4), both days kept in the URL. The open panel is not drawn: two Date Inputs, whose calendars
 * keep the first day before the last. A change goes back to page 1, as every filter does.
 */
export const PartnerCreatedFilter = ({ className }: { className?: string }) => {
  const { t } = useTranslation(['partner', 'common']);
  const [{ createdFrom, createdTo }, setParams] = usePartnerListParams();
  const from = useDayFilter({
    day: createdFrom,
    onDayChange: (day) => {
      void setParams({ createdFrom: day, page: null });
    },
  });
  const to = useDayFilter({
    day: createdTo,
    onDayChange: (day) => {
      void setParams({ createdTo: day, page: null });
    },
  });
  const hasDays = createdFrom !== null || createdTo !== null || from.hasDraft || to.hasDraft;
  const value = getCreatedText(createdFrom, createdTo, t);

  const invalidText = (field: string): string => t(DATE_INVALID_KEY, { field });
  const handleClear = (): void => {
    from.dropDraft();
    to.dropDraft();
    void setParams({ createdFrom: null, createdTo: null, page: null });
  };

  return (
    <Popover
      className={styles.panel}
      label={t('list.filter.created')}
      trigger={
        <button className={cn(styles.trigger, className)} type="button">
          <span className={styles.value}>{t('list.filter.createdValue', { value })}</span>
          <ChevronDownIcon />
        </button>
      }
    >
      <div className={styles.days}>
        <DayFilterBox
          filter={from}
          invalidText={invalidText}
          label={t('list.filter.createdFrom')}
          max={createdTo ?? undefined}
          pickerLabel={t('list.filter.pickFrom')}
        />
        <DayFilterBox
          filter={to}
          invalidText={invalidText}
          label={t('list.filter.createdTo')}
          min={createdFrom ?? undefined}
          pickerLabel={t('list.filter.pickTo')}
        />
      </div>
      <Button
        className={styles.clear}
        disabled={!hasDays}
        onClick={handleClear}
        // The box pressed from keeps the focus until the click: its sentence would push the button away.
        onMouseDown={(event) => event.preventDefault()}
        size="sm"
        variant="ghost"
      >
        {t('list.filter.clearCreated')}
      </Button>
    </Popover>
  );
};
