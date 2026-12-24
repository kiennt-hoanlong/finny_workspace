import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  Button,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { composeRefText, getSampleEntryActions } from '../sample-entry-view';
import { SAMPLE_ENTRY_SORT_KEYS } from '../search-params';
import { SampleEntryCashFlowTargets } from './sample-entry-cash-flow';
import { SampleEntrySortHeader } from './sample-entry-sort-header';
import styles from './sample-entry.module.css';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryAction } from '../sample-entry-view';

/** QT-93 a: the row selected after a write or a link is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

interface ISampleEntryTableProps {
  rows: ISampleEntry[];
  selectedId: string | null;
  canDelete: boolean;
  isBusy: boolean;
  onOpen: (entry: ISampleEntry) => void;
  onAction: (action: TSampleEntryAction, entry: ISampleEntry) => void;
}

const ACTION_KEYS: Record<TSampleEntryAction, string> = {
  edit: 'action.edit',
  deactivate: 'action.deactivate',
  reactivate: 'action.reactivate',
  delete: 'action.delete',
};

/**
 * The entries (4.11 bước 1; Figma a5): code, name, voucher type, expense item, cash flow lines
 * (issue #55), number of lines, "Nạp sẵn" or "Tự thêm", status, then "Ngừng dùng" or "Dùng lại" and
 * "Xóa". The code opens the detail, where "Sửa" is.
 */
export const SampleEntryTable = ({
  rows,
  selectedId,
  canDelete,
  isBusy,
  onOpen,
  onAction,
}: ISampleEntryTableProps) => {
  const { t } = useTranslation('sampleEntry');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {SAMPLE_ENTRY_SORT_KEYS.map((column) => (
            <SampleEntrySortHeader key={column} column={column} />
          ))}
          <GridHeaderCell>{t('column.actions')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            ref={row.id === selectedId ? scrollIntoView : undefined}
            isSelected={row.id === selectedId}
          >
            <GridCell>
              <button className={styles.codeButton} onClick={() => onOpen(row)} type="button">
                {row.code}
              </button>
            </GridCell>
            <GridCell>{row.name}</GridCell>
            <GridCell>{row.voucherType?.name}</GridCell>
            <GridCell>{composeRefText(row.expenseItem)}</GridCell>
            <GridCell>
              <SampleEntryCashFlowTargets targets={row.cashFlowTargets} />
            </GridCell>
            <GridCell type="number">{row.lines.length}</GridCell>
            <GridCell type="status">
              <Badge variant={row.isSeeded ? 'secondary' : 'outline'}>
                {t(row.isSeeded ? 'origin.SEEDED' : 'origin.CUSTOM')}
              </Badge>
            </GridCell>
            <GridCell type="status">
              <Badge variant={row.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`status.${row.status}`)}
              </Badge>
            </GridCell>
            <GridCell>
              <span className={styles.rowActions}>
                {getSampleEntryActions(row, { canUpdate: false, canDelete }).map((action) => (
                  <Button
                    key={action}
                    disabled={isBusy}
                    onClick={() => onAction(action, row)}
                    size="sm"
                    variant="ghost"
                  >
                    {t(ACTION_KEYS[action])}
                  </Button>
                ))}
              </span>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
