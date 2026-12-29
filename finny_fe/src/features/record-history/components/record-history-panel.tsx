import { HistoryPanel } from './history-panel';
import { RecordHistoryTable } from './record-history-table';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { IHistoryEntryText } from '../types';
import type { IHistoryPanelProps } from './history-panel';

interface IRecordHistoryPanelProps extends Omit<
  IHistoryPanelProps<IRecordHistoryEntry>,
  'renderEntries'
> {
  formatEntry: (entry: IRecordHistoryEntry) => IHistoryEntryText;
}

/** "Lịch sử thay đổi" of a record of FIN-01 (QT-34 e, Bảng 3.8): a row per field that changed. */
export const RecordHistoryPanel = ({ formatEntry, ...panel }: IRecordHistoryPanelProps) => (
  <HistoryPanel
    {...panel}
    renderEntries={(entries) => <RecordHistoryTable entries={entries} formatEntry={formatEntry} />}
  />
);
