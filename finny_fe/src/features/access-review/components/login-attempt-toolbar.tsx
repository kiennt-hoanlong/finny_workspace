import { ELoginAttemptResult, ELoginMethod } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import { cn, DayFilterBox, FieldError, readIsoDate, Select, SelectOption } from '@mindra-ui';

import { useSessionsParams } from '../hooks';
import { sessionsSearchParams } from '../search-params';
import { useAttemptDays } from '../use-attempt-days';
import styles from './access-review.module.css';
import { AttemptEmailInput } from './attempt-email-input';

/** Value of the option that keeps every method or result: a select has no `null`. */
const ALL = '';

/** Filters of the attempts tab (Bảng 3.8): date range, email, login method, result. */
export const LoginAttemptToolbar = () => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [{ method, result }, setParams] = useSessionsParams();
  const days = useAttemptDays();

  return (
    <div className={styles.toolbar}>
      <AttemptEmailInput className={cn(styles.filter, styles.search)} />
      {(['from', 'to'] as const).map((box) => (
        <DayFilterBox
          key={box}
          isLabelHidden
          className={styles.dateFilter}
          filter={days.filterOf(box)}
          invalidText={(field) => t(DATE_INVALID_KEY, { field })}
          label={t(`attempts.${box}`)}
          max={box === 'from' ? (readIsoDate(days.to) ?? undefined) : undefined}
          min={box === 'to' ? (readIsoDate(days.from) ?? undefined) : undefined}
          pickerLabel={t('attempts.pickDate')}
        />
      ))}
      <Select
        aria-label={t('attempts.column.method')}
        className={cn(styles.filter, styles.methodFilter)}
        value={method ?? ALL}
        onChange={(event) => {
          const next = sessionsSearchParams.method.parse(event.target.value);
          void setParams({ method: next, page: null });
        }}
      >
        <SelectOption value={ALL}>
          {t('attempts.methodValue', { value: t('attempts.all') })}
        </SelectOption>
        {Object.values(ELoginMethod).map((value) => (
          <SelectOption key={value} value={value}>
            {t('attempts.methodValue', { value: t(`attempts.methodLabel.${value}`) })}
          </SelectOption>
        ))}
      </Select>
      <Select
        aria-label={t('attempts.column.result')}
        className={styles.filter}
        value={result ?? ALL}
        onChange={(event) => {
          const next = sessionsSearchParams.result.parse(event.target.value);
          void setParams({ result: next, page: null });
        }}
      >
        <SelectOption value={ALL}>
          {t('attempts.resultValue', { value: t('attempts.all') })}
        </SelectOption>
        {Object.values(ELoginAttemptResult).map((value) => (
          <SelectOption key={value} value={value}>
            {t('attempts.resultValue', { value: t(`attempts.resultLabel.${value}`) })}
          </SelectOption>
        ))}
      </Select>
      {days.isBackwards ? (
        <FieldError className={styles.daysOrder}>{t('common:history.daysOrder')}</FieldError>
      ) : null}
    </div>
  );
};
