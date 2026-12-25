import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import styles from './record-history.module.css';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { IHistoryEntryText } from '../types';

interface IRecordHistoryTableProps {
  entries: IRecordHistoryEntry[];
  formatEntry: (entry: IRecordHistoryEntry) => IHistoryEntryText;
}

const COLUMNS = ['at', 'actor', 'change', 'before', 'after'] as const;

/** The five columns of a history; on a narrow screen it scrolls sideways in its frame (E23). */
export const RecordHistoryTable = ({ entries, formatEntry }: IRecordHistoryTableProps) => {
  const { t } = useTranslation('common');

  return (
    <div className={styles.frame}>
      <DataGrid className={styles.table}>
        <GridHead>
          <GridRow>
            {COLUMNS.map((column) => (
              <GridHeaderCell key={column}>{t(`history.column.${column}`)}</GridHeaderCell>
            ))}
          </GridRow>
        </GridHead>
        <GridBody>
          {entries.map((entry) => {
            const { change, before, after } = formatEntry(entry);
            return (
              <GridRow key={entry.id}>
                <GridCell>{formatVnDateTime(new Date(entry.occurredAt))}</GridCell>
                <GridCell>{entry.actorName ?? t('history.system')}</GridCell>
                <GridCell>{change}</GridCell>
                <GridCell>{before}</GridCell>
                <GridCell>{after}</GridCell>
              </GridRow>
            );
          })}
        </GridBody>
      </DataGrid>
    </div>
  );
};
