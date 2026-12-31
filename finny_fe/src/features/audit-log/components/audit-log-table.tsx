import { EAuditLogSort } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDateTimeSeconds } from '@/lib';
import {
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridRow,
  GridSortHeaderCell,
} from '@mindra-ui';

import { useAuditLabels } from '../use-audit-labels';
import { AuditActionBadge } from './audit-action-badge';
import styles from './audit-log.module.css';

import type { EAuditLogSortDirection, IAuditLogRow } from '@finny/shared';
import type { KeyboardEvent } from 'react';

/** The seven columns, in the order of UC-02 step 2. Each sorts the list (decided by the owner). */
const COLUMNS = [
  EAuditLogSort.OccurredAt,
  EAuditLogSort.Company,
  EAuditLogSort.Actor,
  EAuditLogSort.Action,
  EAuditLogSort.Module,
  EAuditLogSort.ObjectType,
  EAuditLogSort.Subject,
] as const;

interface IAuditLogTableProps {
  lines: IAuditLogRow[];
  sort: EAuditLogSort;
  direction: EAuditLogSortDirection;
  onSort: (column: EAuditLogSort) => void;
  /** The line whose details show under the list. */
  selectedSeq: number | null;
  onSelect: (seq: number) => void;
}

/** The lines of the log, read only (QT-06). A line opens its details by a click or by Enter. */
export const AuditLogTable = ({
  lines,
  sort,
  direction,
  onSort,
  selectedSeq,
  onSelect,
}: IAuditLogTableProps) => {
  const { t } = useTranslation('auditLog');
  const { moduleName, objectTypeName } = useAuditLabels();

  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, seq: number): void => {
    if (event.key === 'Enter') onSelect(seq);
  };

  return (
    <div className={styles.tableScroll}>
      <DataGrid className={styles.table}>
        <GridHead>
          <GridRow>
            {COLUMNS.map((column) => (
              <GridSortHeaderCell
                key={column}
                onSort={() => onSort(column)}
                sorted={sort === column ? direction : null}
              >
                {t(`column.${column}`)}
              </GridSortHeaderCell>
            ))}
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <GridRow
              key={line.seq}
              className={cn(styles.line)}
              isSelected={line.seq === selectedSeq}
              onClick={() => onSelect(line.seq)}
              onKeyDown={(event) => handleKeyDown(event, line.seq)}
              tabIndex={0}
            >
              <GridCell>{formatVnDateTimeSeconds(new Date(line.occurredAt))}</GridCell>
              <GridCell>{line.companyName ?? t('shared')}</GridCell>
              <GridCell>{line.actorName ?? t('common:history.system')}</GridCell>
              <GridCell type="status">
                <AuditActionBadge action={line.action} />
              </GridCell>
              <GridCell>{moduleName(line.module)}</GridCell>
              <GridCell>{objectTypeName(line.objectType)}</GridCell>
              <GridCell>{line.objectLabel}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
