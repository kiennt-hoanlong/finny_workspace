import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import {
  Button,
  CalendarIcon,
  cn,
  DayFilterBox,
  Field,
  FieldError,
  FieldLabel,
  formatIsoAsVnDate,
  Popover,
} from '@mindra-ui';

import { usePartnerListParams } from '../use-partner-list';
import styles from './partner-created-filter.module.css';
import toolbarStyles from './partner-list-toolbar.module.css';

import type { TFunction } from 'i18next';

import type { TPartnerCreatedDays } from '../use-partner-created-days';

/** "01/01/2027 – 31/01/2027", one end of the range, or every day. */
const getCreatedText = (
  { createdFrom: from, createdTo: to }: TPartnerCreatedDays,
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
 * "Ngày tạo" of the partner list: the days it filters by, and a panel with a Date Input for each,
 * whose calendars keep the first day before the last. Typed the other way round, the two days filter
 * nothing: the sentence of MSG-CHUNG-16 stands under the field (Figma 1474:173103), and in the panel,
 * which covers it.
 */
export const PartnerCreatedFilter = ({ days }: { days: TPartnerCreatedDays }) => {
  const { t } = useTranslation(['partner', 'common']);
  const id = useId();
  const [, setParams] = usePartnerListParams();
  const { from, to, createdFrom, createdTo, isBackwards } = days;
  const [labelId, valueId, orderId] = [`${id}-label`, `${id}-value`, `${id}-order`];
  const orderText = isBackwards ? t('common:history.daysOrder') : undefined;

  const invalidText = (field: string): string => t(DATE_INVALID_KEY, { field });
  const handleClear = (): void => {
    days.dropDrafts();
    void setParams({ createdFrom: null, createdTo: null, page: null });
  };

  return (
    <Field className={cn(toolbarStyles.filter, toolbarStyles.created)}>
      <FieldLabel id={labelId}>{t('list.filter.created')}</FieldLabel>
      <Popover
        align="end"
        className={styles.panel}
        label={t('list.filter.created')}
        trigger={
          <button
            aria-describedby={isBackwards ? orderId : undefined}
            aria-labelledby={`${labelId} ${valueId}`}
            className={cn(styles.trigger, isBackwards && styles.backwards)}
            type="button"
          >
            <span className={styles.value} id={valueId}>
              {getCreatedText(days, t)}
            </span>
            <CalendarIcon />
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
        <FieldError>{orderText}</FieldError>
        <Button
          className={styles.clear}
          disabled={!days.hasEntry}
          onClick={handleClear}
          // The box pressed from keeps the focus until the click: its sentence would push the button away.
          onMouseDown={(event) => event.preventDefault()}
          size="sm"
          variant="ghost"
        >
          {t('list.filter.clearCreated')}
        </Button>
      </Popover>
      {/* Not an alert: the panel is open when the range turns, and says it there. */}
      <FieldError id={orderId} role={undefined}>
        {orderText}
      </FieldError>
    </Field>
  );
};
