import { ELoginAttemptResult, ELoginMethod } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import { cn, DayFilterField, Select, SelectOption } from '@mindra-ui';

import { useSessionsParams } from '../hooks';
import { sessionsSearchParams } from '../search-params';
import styles from './access-review.module.css';
import { AttemptEmailInput } from './attempt-email-input';

/** Value of the option that keeps every method or result: a select has no `null`. */
const ALL = '';

/** Filters of the attempts tab (Bảng 3.8): date range, email, login method, result. */
export const LoginAttemptToolbar = () => {
  const { t } = useTranslation(['accessReview', 'common']);
  const [{ from, to, method, result }, setParams] = useSessionsParams();
  const invalidText = (field: string): string => t(DATE_INVALID_KEY, { field });

  return (
    <div className={styles.toolbar}>
      <AttemptEmailInput className={cn(styles.filter, styles.search)} />
      <DayFilterField
        isLabelHidden
        className={styles.dateFilter}
        invalidText={invalidText}
        label={t('attempts.from')}
        max={to ?? undefined}
        pickerLabel={t('attempts.pickDate')}
        value={from}
        onValueChange={(value) => {
          void setParams({ from: value, page: null });
        }}
      />
      <DayFilterField
        isLabelHidden
        className={styles.dateFilter}
        invalidText={invalidText}
        label={t('attempts.to')}
        min={from ?? undefined}
        pickerLabel={t('attempts.pickDate')}
        value={to}
        onValueChange={(value) => {
          void setParams({ to: value, page: null });
        }}
      />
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
    </div>
  );
};
