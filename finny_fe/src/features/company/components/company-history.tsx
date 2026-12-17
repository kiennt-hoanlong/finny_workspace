import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  DataGrid,
  DateRange,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Skeleton,
} from '@mindra-ui';

import { formatCompanyHistoryValue, getCompanyHistoryChangeKey } from '../format';
import { useCompanyHistoryQuery } from '../hooks';
import { CompanySection } from './company-section';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

/**
 * Tab "Lịch sử thay đổi" of the company page (FIN-01 UC 4.6, step 9; Figma 823:12096): the
 * changes between two days, newest first, a first page of 50.
 */
export const CompanyHistory = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation(['company', 'common']);
  const [range, setRange] = useState<IHistoryRange>({ from: null, to: null });
  const { data, error } = useCompanyHistoryQuery(company.id, range);

  if (error) throw error;

  return (
    <div className={styles.detail}>
      <DateRange
        fromLabel={t('history.from', { ns: 'common' })}
        onValueChange={setRange}
        pickerLabel={t('history.pickDate', { ns: 'common' })}
        toLabel={t('history.to', { ns: 'common' })}
        value={range}
      />
      {data ? (
        <CompanySection
          note={t('history.note', { count: data.meta.total })}
          title={t('history.title', { code: company.code })}
        >
          <div className={styles.tableScroll}>
            <DataGrid>
              <GridHead>
                <GridRow>
                  <GridHeaderCell>{t('history.column.at')}</GridHeaderCell>
                  <GridHeaderCell>{t('history.column.actor')}</GridHeaderCell>
                  <GridHeaderCell>{t('history.column.change')}</GridHeaderCell>
                  <GridHeaderCell>{t('history.column.before')}</GridHeaderCell>
                  <GridHeaderCell>{t('history.column.after')}</GridHeaderCell>
                </GridRow>
              </GridHead>
              <GridBody>
                {data.items.map((entry) => (
                  <GridRow key={entry.id}>
                    <GridCell>{formatVnDateTime(new Date(entry.occurredAt))}</GridCell>
                    <GridCell>{entry.actorName ?? t('history.system')}</GridCell>
                    <GridCell>{t(getCompanyHistoryChangeKey(entry))}</GridCell>
                    <GridCell>{formatCompanyHistoryValue(entry, entry.before, t)}</GridCell>
                    <GridCell>{formatCompanyHistoryValue(entry, entry.after, t)}</GridCell>
                  </GridRow>
                ))}
              </GridBody>
            </DataGrid>
          </div>
        </CompanySection>
      ) : (
        <Skeleton aria-busy="true" className={styles.dialogSkeleton} />
      )}
    </div>
  );
};
