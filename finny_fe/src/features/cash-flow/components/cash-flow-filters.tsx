import { useId } from 'react';

import { ECashFlowClassification, ECashFlowIndicatorSource } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth, useAccountingLookupsQuery } from '@/features/journal';
import { Button, Checkbox, Field, FieldLabel, MultiSelect, Select, SelectOption } from '@mindra-ui';

import { choosableIndicators, formatCodedName, formatPeriods } from '../format';
import { cashFlowSearchParams } from '../search-params';
import { useCashFlowParams } from '../use-cash-flow-params';
import styles from './cash-flow.module.css';

import type { IAccountingOverviewPeriod, TCashFlowPeriod } from '@finny/shared';

import type { TCashFlowParams } from '../search-params';

/** Value of the option that keeps every line: a select has no `null`. */
const ALL = '';

const orNull = (value: string): string | null => (value === ALL ? null : value);

type TFilterChange = Partial<Omit<TCashFlowParams, 'page'>>;

interface ICashFlowFiltersProps {
  /** The periods of the company, newest first. */
  periods: readonly IAccountingOverviewPeriod[];
  /** Those on screen: one at least. */
  chosen: readonly TCashFlowPeriod[];
  /** Set for a user who may post: the button "Gán chỉ tiêu", for the rows ticked. */
  bulk?: { selectedCount: number; onOpen: () => void };
}

/**
 * The filters of the lines (UC 4.14 bước 2; Figma 1709:199488, 1665:234517): one period or more, the
 * indicator, who chose it, the fund source, and "only money moved inside the group". The last period
 * taken out gives way to the one the page opens with. A change goes back to page 1.
 */
export const CashFlowFilters = ({ periods, chosen, bulk }: ICashFlowFiltersProps) => {
  const { t } = useTranslation('cashFlow');
  const id = useId();
  const [{ indicator, source, cashSource, internal }, setParams] = useCashFlowParams();
  const lookups = useAccountingLookupsQuery().data;

  const change = (next: TFilterChange): void => {
    void setParams({ ...next, page: null });
  };

  return (
    <div className={styles.filters}>
      <Field className={styles.periodField}>
        <FieldLabel htmlFor={`${id}-period`}>{t('filters.period')}</FieldLabel>
        <MultiSelect
          id={`${id}-period`}
          onValueChange={(period) => change({ period })}
          summary={chosen.length > 1 ? formatPeriods(chosen, periods) : undefined}
          value={chosen.map((period) => period.id)}
        >
          {periods.map((option) => (
            <SelectOption key={option.id} value={option.id}>
              {t(option.isLocked ? 'filters.periodLocked' : 'filters.periodOpen', {
                period: formatMonth(option.startDate),
              })}
            </SelectOption>
          ))}
        </MultiSelect>
      </Field>
      <Field className={styles.indicatorField}>
        <FieldLabel htmlFor={`${id}-indicator`}>{t('filters.indicator')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-indicator`}
          onChange={(event) => change({ indicator: orNull(event.target.value) })}
          value={indicator ?? ALL}
        >
          <SelectOption value={ALL}>{t('filters.all')}</SelectOption>
          <SelectOption value={ECashFlowClassification.Unclassified}>
            {t('classification.UNCLASSIFIED')}
          </SelectOption>
          <SelectOption value={ECashFlowClassification.Excluded}>
            {t('classification.EXCLUDED')}
          </SelectOption>
          {choosableIndicators(lookups?.cashFlowIndicators ?? []).map((option) => (
            <SelectOption key={option.id} value={option.id}>
              {formatCodedName(option)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.sourceField}>
        <FieldLabel htmlFor={`${id}-source`}>{t('filters.source')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-source`}
          value={source ?? ALL}
          onChange={(event) =>
            change({ source: cashFlowSearchParams.source.parse(event.target.value) })
          }
        >
          <SelectOption value={ALL}>{t('filters.all')}</SelectOption>
          {Object.values(ECashFlowIndicatorSource).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`source.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.sourceField}>
        <FieldLabel htmlFor={`${id}-cash-source`}>{t('filters.cashSource')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-cash-source`}
          onChange={(event) => change({ cashSource: orNull(event.target.value) })}
          value={cashSource ?? ALL}
        >
          <SelectOption value={ALL}>{t('filters.all')}</SelectOption>
          {(lookups?.cashSources ?? []).map((option) => (
            <SelectOption key={option.id} value={option.id}>
              {formatCodedName(option)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <label className={styles.check}>
        <Checkbox
          checked={internal}
          onChange={(event) => change({ internal: event.target.checked })}
        />
        {t('filters.internal')}
      </label>
      {bulk ? (
        <Button
          className={styles.bulkButton}
          disabled={bulk.selectedCount === 0}
          onClick={bulk.onOpen}
          variant="outline"
        >
          {t('bulk.open')}
        </Button>
      ) : null}
    </div>
  );
};
