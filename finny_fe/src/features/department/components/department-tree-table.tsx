import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '@mindra-ui';

import { getVisibleTreeLines } from '../tree-view';
import { DepartmentStatusBadge } from './department-status-badge';
import styles from './department.module.css';

import type { IDepartmentTreeRow } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface IDepartmentTreeTableProps {
  rows: IDepartmentTreeRow[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

const SELECT_KEYS = new Set(['Enter', ' ']);

/**
 * The department tree (FIN-01 UC 4.7, step 1; Figma 736:295173): the columns both designs share
 * (plan B10), a branch opens and closes, and a click selects the row the buttons act on. An empty
 * tree has no line of its own: the design draws none.
 */
export const DepartmentTreeTable = ({ rows, selectedId, onSelect }: IDepartmentTreeTableProps) => {
  const { t } = useTranslation('department');
  const [closedIds, setClosedIds] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string): void =>
    setClosedIds((previous) => {
      const next = new Set(previous);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, id: string): void => {
    if (event.target !== event.currentTarget || !SELECT_KEYS.has(event.key)) return;
    event.preventDefault();
    onSelect(id);
  };

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('column.name')}</GridHeaderCell>
          <GridHeaderCell>{t('column.head')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('column.employees')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {getVisibleTreeLines(rows, closedIds).map(({ row, kind }) => (
          <GridRow
            key={row.id}
            className={styles.row}
            isSelected={row.id === selectedId}
            onClick={() => onSelect(row.id)}
            onKeyDown={(event) => handleKeyDown(event, row.id)}
            tabIndex={0}
          >
            <GridTreeCell
              kind={kind}
              level={row.depth}
              onToggle={() => toggle(row.id)}
              toggleLabel={row.code}
            >
              {row.code}
            </GridTreeCell>
            <GridCell>{row.name}</GridCell>
            <GridCell>{row.head?.name}</GridCell>
            <GridCell type="number">{formatVnNumber(row.activeEmployeeCount, 0)}</GridCell>
            <GridCell type="status">
              <DepartmentStatusBadge status={row.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
