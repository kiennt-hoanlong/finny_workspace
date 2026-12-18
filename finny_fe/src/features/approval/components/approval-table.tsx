import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatApprovalTime } from '../format';
import { ApprovalStatusBadge } from './approval-status-badge';
import styles from './approval.module.css';

import type { IApprovalRequest } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface IApprovalTableProps {
  rows: IApprovalRequest[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const OPEN_KEYS = new Set(['Enter', ' ']);

/**
 * "Yêu cầu xác nhận" (FIN-21 4.9 bước 4, Figma 736:321965): when, the company, the kind, the
 * record, who asked and the status. A press on a row shows its detail below (bước 5).
 */
export const ApprovalTable = ({ rows, selectedId, onSelect }: IApprovalTableProps) => {
  const { t } = useTranslation('approval');

  const handleKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, id: string): void => {
    if (event.target !== event.currentTarget || !OPEN_KEYS.has(event.key)) return;
    event.preventDefault();
    onSelect(id);
  };

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.requestedAt')}</GridHeaderCell>
          <GridHeaderCell>{t('column.company')}</GridHeaderCell>
          <GridHeaderCell>{t('column.kind')}</GridHeaderCell>
          <GridHeaderCell>{t('column.target')}</GridHeaderCell>
          <GridHeaderCell>{t('column.requester')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            className={styles.row}
            isSelected={row.id === selectedId}
            onClick={() => onSelect(row.id)}
            onKeyDown={(event) => handleKeyDown(event, row.id)}
            tabIndex={0}
          >
            <GridCell>{formatApprovalTime(row.requestedAt)}</GridCell>
            <GridCell>{row.company?.name}</GridCell>
            <GridCell>{t(`kind.${row.kind}`)}</GridCell>
            <GridCell>{t(`target.${row.targetType}`, { label: row.targetLabel })}</GridCell>
            <GridCell>{row.requester.fullName}</GridCell>
            <GridCell type="status">
              <ApprovalStatusBadge status={row.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
