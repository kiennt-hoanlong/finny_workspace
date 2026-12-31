import { useTranslation } from 'react-i18next';

import {
  Badge,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import styles from './record-history.module.css';

import type { IRecordHistoryComparisonRow } from '@finny/shared';

import type { TFormatHistoryChange, TFormatHistoryKey } from '../types';

interface IHistoryComparisonProps {
  rows: IRecordHistoryComparisonRow[];
  formatChange: TFormatHistoryChange;
  formatKey?: TFormatHistoryKey;
}

const COLUMNS = ['field', 'before', 'after'] as const;

/**
 * The table that compares a milestone's values before and after (FIN-21 UC-03 step 3): a row a
 * field, the changed ones marked by a word as well as by their colour.
 */
export const HistoryComparison = ({ rows, formatChange, formatKey }: IHistoryComparisonProps) => {
  const { t } = useTranslation('common');

  return (
    <DataGrid className={styles.comparison}>
      <GridHead>
        <GridRow>
          {COLUMNS.map((column) => (
            <GridHeaderCell key={column}>{t(`history.comparison.${column}`)}</GridHeaderCell>
          ))}
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row, index) => {
          const text = formatChange(row);
          const label = row.key === null ? text.change : (formatKey?.(row.key) ?? row.key);
          return (
            <GridRow
              // A line stores a field once, but two rows may be worded alike.
              key={`${label}-${String(index)}`}
              className={cn(row.isChanged && styles.changed)}
            >
              <GridCell>
                {label}
                {row.isChanged ? (
                  <Badge className={styles.changedMark}>{t('history.comparison.changed')}</Badge>
                ) : null}
              </GridCell>
              <GridCell>{text.before}</GridCell>
              <GridCell>{text.after}</GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
