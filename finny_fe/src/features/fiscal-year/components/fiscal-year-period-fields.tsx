import { useTranslation } from 'react-i18next';

import {
  cn,
  Field,
  FieldError,
  FieldLabel,
  Input,
  LimitedInput,
  Select,
  SelectOption,
} from '@mindra-ui';

import {
  getBaseRegimeKey,
  getMonthlyPeriods,
  getPeriodLabel,
  isTwelveMonths,
} from '../fiscal-year-view';
import { FiscalYearDateField } from './fiscal-year-date-field';
import styles from './fiscal-year.module.css';

import type { TFiscalYearFormValues } from '../schemas';
import type { IFiscalYearFormRules } from '../types';
import type { TFiscalYearFormApi, TFiscalYearFormHandlers } from '../use-fiscal-year-form';

export interface IFiscalYearFieldsProps {
  form: TFiscalYearFormApi;
  handlers: TFiscalYearFormHandlers;
  rules: IFiscalYearFormRules;
  /** The sentence under a field: what the form checks itself, or the refusal of the backend. */
  errorOf: (name: keyof TFiscalYearFormValues) => string | null;
}

const FOUR_DIGITS = 4;

/**
 * Rows 1 to 6 and 11 of Bảng 4.3, in the layout of Figma 673:136898: the company, the year, the
 * two dates, "Kỳ đầu tiên dùng Finny" on the first year, and the two accounting regimes.
 */
export const FiscalYearPeriodFields = ({
  form,
  handlers,
  rules,
  errorOf,
  companyName,
}: IFiscalYearFieldsProps & { companyName: string }) => {
  const { t } = useTranslation('fiscalYear');
  const { t: tCommon } = useTranslation('common');
  const [year, startDate, endDate, firstPeriodStart] = form.watch([
    'year',
    'startDate',
    'endDate',
    'firstPeriodStart',
  ]);
  const periods = getMonthlyPeriods(startDate, endDate);
  const canChoosePeriod = rules.canChooseFirstPeriod && !rules.isFirstPeriodLocked;
  const periodText = (periodStart: string): string =>
    periodStart === '' ? '' : t('field.periodOption', { period: getPeriodLabel(periodStart) });
  const startHintKey = rules.isFirstYear ? 'hint.startFirstYear' : 'hint.startNextYear';
  const hasStartHint = rules.filledStartDate !== null && startDate === rules.filledStartDate;
  const hasEndHint = rules.filledStartDate !== null && isTwelveMonths(startDate, endDate);

  return (
    <>
      <Field>
        <FieldLabel className={styles.required} htmlFor="fiscal-year-company">
          {t('field.company')}
        </FieldLabel>
        <Input readOnly className={styles.readOnly} id="fiscal-year-company" value={companyName} />
      </Field>
      <Field data-invalid={Boolean(errorOf('year'))}>
        <FieldLabel className={styles.required} htmlFor="fiscal-year-year">
          {t('field.year')}
        </FieldLabel>
        <LimitedInput
          aria-invalid={Boolean(errorOf('year'))}
          autoComplete="off"
          className={cn(rules.areDatesLocked && styles.readOnly)}
          cutNote={tCommon('input.cut', { field: t('field.year'), max: FOUR_DIGITS })}
          id="fiscal-year-year"
          inputMode="numeric"
          maxLength={FOUR_DIGITS}
          onChange={(event) => handlers.changeYear(event.target.value)}
          readOnly={rules.areDatesLocked}
          value={year}
        />
        <FieldError>{errorOf('year')}</FieldError>
      </Field>
      <FiscalYearDateField
        isRequired
        errorText={errorOf('startDate')}
        hint={hasStartHint ? t(startHintKey) : null}
        id="fiscal-year-start"
        isReadOnly={rules.areDatesLocked}
        label={t('field.startDate')}
        onChange={handlers.changeStartDate}
        value={startDate}
      />
      <FiscalYearDateField
        isRequired
        errorText={errorOf('endDate')}
        hint={hasEndHint ? t('hint.twelveMonths') : null}
        id="fiscal-year-end"
        isReadOnly={rules.areDatesLocked}
        label={t('field.endDate')}
        onChange={handlers.changeEndDate}
        value={endDate}
      />
      {rules.isFirstYear ? (
        <Field className={styles.firstColumn} data-invalid={Boolean(errorOf('firstPeriodStart'))}>
          <FieldLabel className={styles.required} htmlFor="fiscal-year-first-period">
            {t('field.firstPeriod')}
          </FieldLabel>
          {canChoosePeriod ? (
            <Select
              id="fiscal-year-first-period"
              onChange={(event) => handlers.set('firstPeriodStart', event.target.value)}
              value={firstPeriodStart}
            >
              {periods.map((period) => (
                <SelectOption key={period.startDate} value={period.startDate}>
                  {periodText(period.startDate)}
                </SelectOption>
              ))}
            </Select>
          ) : (
            <Input
              readOnly
              className={styles.readOnly}
              id="fiscal-year-first-period"
              value={periodText(firstPeriodStart)}
            />
          )}
          {rules.canChooseFirstPeriod ? null : (
            <p className={cn(styles.muted, 'mindra-text-xs-regular')}>
              {t('hint.firstPeriodReadOnly')}
            </p>
          )}
          {canChoosePeriod && rules.filledStartDate !== null ? (
            <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('hint.firstPeriod')}</p>
          ) : null}
          <FieldError>{errorOf('firstPeriodStart')}</FieldError>
        </Field>
      ) : null}
      <Field className={styles.firstColumn}>
        <FieldLabel htmlFor="fiscal-year-base-regime">{t('field.baseRegime')}</FieldLabel>
        <Input
          readOnly
          className={styles.readOnly}
          id="fiscal-year-base-regime"
          value={t(getBaseRegimeKey(startDate))}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="fiscal-year-misa-regime">{t('field.misaRegime')}</FieldLabel>
        <Input
          readOnly
          className={styles.readOnly}
          id="fiscal-year-misa-regime"
          value={t('regime')}
        />
      </Field>
    </>
  );
};
