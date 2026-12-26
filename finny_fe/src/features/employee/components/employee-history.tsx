import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Card,
  CardHeader,
  CardTitle,
  cn,
  DataGrid,
  DateInput,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Skeleton,
} from '@mindra-ui';

import { getHistoryChangeKey } from '../format';
import { useEmployeeHistoryQuery } from '../hooks';
import styles from './employee.module.css';

import type { TRecordHistoryValue } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

const show = (value: TRecordHistoryValue): string => (typeof value === 'string' ? value : '');

/**
 * "Lịch sử thay đổi" of a record (QT-34 e, Figma 739:103059): newest first, personal numbers
 * masked by the backend.
 */
export const EmployeeHistory = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation('employee');
  const [range, setRange] = useState<IHistoryRange>({ from: null, to: null });
  const { data, error } = useEmployeeHistoryQuery(employeeId, range);

  if (error) throw error;
  if (!data) return <Skeleton aria-busy="true" className={styles.empty} />;

  return (
    <div className={styles.column}>
      <div className={styles.toolbar}>
        <DateInput
          aria-label={t('history.from')}
          max={range.to ?? undefined}
          onValueChange={(from) => setRange((current) => ({ ...current, from }))}
          pickerLabel={t('pickDate')}
          placeholder={t('history.from')}
          value={range.from}
        />
        <DateInput
          aria-label={t('history.to')}
          min={range.from ?? undefined}
          onValueChange={(to) => setRange((current) => ({ ...current, to }))}
          pickerLabel={t('pickDate')}
          placeholder={t('history.to')}
          value={range.to}
        />
      </div>
      <Card className={styles.listCard}>
        <CardHeader className={styles.cardHeader}>
          <CardTitle>{t('history.title')}</CardTitle>
          <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('history.count', { count: data.meta.total })}
          </span>
        </CardHeader>
        {data.items.length > 0 ? (
          <DataGrid className={styles.table}>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('history.occurredAt')}</GridHeaderCell>
                <GridHeaderCell>{t('history.actor')}</GridHeaderCell>
                <GridHeaderCell>{t('history.changeLabel')}</GridHeaderCell>
                <GridHeaderCell>{t('history.before')}</GridHeaderCell>
                <GridHeaderCell>{t('history.after')}</GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>
              {data.items.map((entry) => (
                <GridRow key={entry.id}>
                  <GridCell>{formatVnDateTime(new Date(entry.occurredAt))}</GridCell>
                  <GridCell>{entry.actorName ?? t('history.system')}</GridCell>
                  <GridCell>{t(getHistoryChangeKey(entry))}</GridCell>
                  <GridCell>{show(entry.before)}</GridCell>
                  <GridCell>{show(entry.after)}</GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('history.empty')}</p>
        )}
      </Card>
    </div>
  );
};
