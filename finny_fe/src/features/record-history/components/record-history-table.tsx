import { useState } from 'react';

import { ERecordHistoryChange } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { HistoryMilestone } from './history-milestone';
import styles from './record-history.module.css';

import type { IRecordHistoryChange, IRecordHistoryEntry } from '@finny/shared';

import type { TFormatHistoryChange, TFormatHistoryKey } from '../types';

interface IRecordHistoryTableProps {
  entries: IRecordHistoryEntry[];
  formatEntry: TFormatHistoryChange;
  formatKey?: TFormatHistoryKey;
}

const COLUMNS = ['at', 'actor', 'change', 'before', 'after'] as const;

/** The changes every kind of record words alike: the record is gone, or a file of it changed. */
const SHARED_CHANGES: ReadonlySet<ERecordHistoryChange> = new Set([
  ERecordHistoryChange.Deleted,
  ERecordHistoryChange.FileAttached,
  ERecordHistoryChange.FileEdited,
  ERecordHistoryChange.FileDetached,
]);

const toText = (value: IRecordHistoryChange['before']): string =>
  typeof value === 'string' ? value : '';

/**
 * The five columns of a history, one milestone a save; on a narrow screen it scrolls sideways in
 * its frame (E36). The milestones opened stay open while older ones are added under them.
 */
export const RecordHistoryTable = ({
  entries,
  formatEntry,
  formatKey,
}: IRecordHistoryTableProps) => {
  const { t } = useTranslation('common');
  const [unfoldedIds, setUnfoldedIds] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string): void => {
    const next = new Set(unfoldedIds);
    if (!next.delete(id)) next.add(id);
    setUnfoldedIds(next);
  };
  const formatChange: TFormatHistoryChange = (change) =>
    SHARED_CHANGES.has(change.change)
      ? {
          change: t(`history.change.${change.change}`),
          before: toText(change.before),
          after: toText(change.after),
        }
      : formatEntry(change);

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
          {entries.map((entry) => (
            <HistoryMilestone
              key={entry.id}
              entry={entry}
              formatChange={formatChange}
              formatKey={formatKey}
              isOpen={unfoldedIds.has(entry.id)}
              onToggle={() => toggle(entry.id)}
            />
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
