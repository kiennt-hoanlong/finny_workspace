import { useTranslation } from 'react-i18next';

import { formatVnDateTimeSeconds } from '@/lib';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { useAuditLabels } from '../use-audit-labels';
import { AuditActionBadge } from './audit-action-badge';
import styles from './audit-log.module.css';

import type { IAuditLogRow } from '@finny/shared';
import type { KeyboardEvent } from 'react';

/**
 * The seven columns, in the order of UC-02 step 2. None sorts: the list always comes newest first
 * (decided by the owner, 31/12/2026).
 */
const COLUMNS = [
  'occurredAt',
  'company',
  'actor',
  'action',
  'module',
  'objectType',
  'subject',
] as const;

interface IAuditLogTableProps {
  lines: IAuditLogRow[];
  /** The line whose details show under the list. */
  selectedSeq: number | null;
  onSelect: (seq: number) => void;
}

/** The lines of the log, read only (QT-06). A line opens its details by a click or by Enter. */
export const AuditLogTable = ({ lines, selectedSeq, onSelect }: IAuditLogTableProps) => {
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
              <GridHeaderCell key={column}>{t(`column.${column}`)}</GridHeaderCell>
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
