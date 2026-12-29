import { useId } from 'react';

import { EReconciliationRunKind, EReconciliationRunStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DATE_INVALID_KEY } from '@/lib';
import { Checkbox, DateRange, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { reconciliationSearchParams } from '../search-params';
import { useReconciliationParams } from '../use-reconciliation-params';
import styles from './reconciliation.module.css';

import type { TReconciliationParams } from '../search-params';

/** Value of the option that keeps every run: a select has no `null`. */
const ALL = '';

type TFilterChange = Partial<
  Pick<TReconciliationParams, 'from' | 'to' | 'kind' | 'status' | 'openOnly'>
>;

/**
 * The filters of the runs (Figma 745:27015; bước 6): days the runs started on, run type, status,
 * and "only runs with lines still open". A change goes back to the first page and to its newest run.
 */
export const RunFilters = () => {
  const { t } = useTranslation(['reconciliation', 'common']);
  const id = useId();
  const [{ from, to, kind, status, openOnly }, setParams] = useReconciliationParams();

  const change = (next: TFilterChange): void => {
    void setParams({ ...next, page: null, run: null, line: null, linePage: null });
  };

  return (
    <div className={styles.filters}>
      <DateRange
        fromLabel={t('filters.from')}
        invalidText={(field) => t(DATE_INVALID_KEY, { field })}
        onValueChange={change}
        pickerLabel={t('filters.pickDay')}
        toLabel={t('filters.to')}
        value={{ from, to }}
      />
      <Field className={styles.selectField}>
        <FieldLabel htmlFor={`${id}-kind`}>{t('filters.kind')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-kind`}
          value={kind ?? ALL}
          onChange={(event) =>
            change({ kind: reconciliationSearchParams.kind.parse(event.target.value) })
          }
        >
          <SelectOption value={ALL}>{t('filters.all')}</SelectOption>
          {Object.values(EReconciliationRunKind).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`kind.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.selectField}>
        <FieldLabel htmlFor={`${id}-status`}>{t('filters.status')}</FieldLabel>
        <Select
          className={styles.select}
          id={`${id}-status`}
          value={status ?? ALL}
          onChange={(event) =>
            change({ status: reconciliationSearchParams.status.parse(event.target.value) })
          }
        >
          <SelectOption value={ALL}>{t('filters.all')}</SelectOption>
          {Object.values(EReconciliationRunStatus).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`runStatus.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <label className={styles.check}>
        <Checkbox
          checked={openOnly}
          onChange={(event) => change({ openOnly: event.target.checked })}
        />
        {t('filters.openOnly')}
      </label>
    </div>
  );
};
