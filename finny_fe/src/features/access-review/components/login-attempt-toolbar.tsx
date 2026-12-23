import { ELoginAttemptResult, ELoginMethod } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, DateInput, Select, SelectOption } from '@mindra-ui';

import { useSessionsParams } from '../hooks';
import { sessionsSearchParams } from '../search-params';
import styles from './access-review.module.css';
import { AttemptEmailInput } from './attempt-email-input';

/** Value of the option that keeps every method or result: a select has no `null`. */
const ALL = '';

/** Filters of the attempts tab (Bảng 3.8): date range, email, login method, result. */
export const LoginAttemptToolbar = () => {
  const { t } = useTranslation('accessReview');
  const [{ from, to, method, result }, setParams] = useSessionsParams();

  return (
    <div className={styles.toolbar}>
      <AttemptEmailInput className={cn(styles.filter, styles.search)} />
      <DateInput
        aria-label={t('attempts.from')}
        className={styles.dateFilter}
        max={to ?? undefined}
        pickerLabel={t('attempts.pickDate')}
        placeholder={t('attempts.from')}
        value={from}
        onValueChange={(value) => {
          void setParams({ from: value, page: null });
        }}
      />
      <DateInput
        aria-label={t('attempts.to')}
        className={styles.dateFilter}
        min={from ?? undefined}
        pickerLabel={t('attempts.pickDate')}
        placeholder={t('attempts.to')}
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
