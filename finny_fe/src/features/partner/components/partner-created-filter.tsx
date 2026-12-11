import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import {
  Button,
  ChevronDownIcon,
  cn,
  DateInput,
  Field,
  FieldLabel,
  formatIsoAsVnDate,
  Popover,
} from '@mindra-ui';

import { usePartnerListParams } from '../hooks';
import styles from './partner-created-filter.module.css';

import type { TFunction } from 'i18next';

/** "01/01/2027 – 31/01/2027", one end of the range, or every day. */
const getCreatedText = (
  from: string | null,
  to: string | null,
  t: TFunction<'partner'>,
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
  const { t } = useTranslation('partner');
  const fromId = useId();
  const toId = useId();
  const [{ createdFrom, createdTo }, setParams] = usePartnerListParams();
  const hasDays = createdFrom !== null || createdTo !== null;
  const value = getCreatedText(createdFrom, createdTo, t);

  const handleClear = (): void => {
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
        <Field>
          <FieldLabel htmlFor={fromId}>{t('list.filter.createdFrom')}</FieldLabel>
          <DateInput
            id={fromId}
            max={createdTo ?? undefined}
            pickerLabel={t('list.filter.pickFrom')}
            value={createdFrom}
            onValueChange={(day) => {
              void setParams({ createdFrom: day, page: null });
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={toId}>{t('list.filter.createdTo')}</FieldLabel>
          <DateInput
            id={toId}
            min={createdFrom ?? undefined}
            pickerLabel={t('list.filter.pickTo')}
            value={createdTo}
            onValueChange={(day) => {
              void setParams({ createdTo: day, page: null });
            }}
          />
        </Field>
      </div>
      <Button
        className={styles.clear}
        disabled={!hasDays}
        onClick={handleClear}
        size="sm"
        variant="ghost"
      >
        {t('list.filter.clearCreated')}
      </Button>
    </Popover>
  );
};
