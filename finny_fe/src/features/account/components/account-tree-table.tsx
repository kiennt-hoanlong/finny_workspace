import { useState } from 'react';

import { ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridTreeCell,
} from '@mindra-ui';

import { getAccountTreeLines, getTrackingLabels } from '../account-view';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface IAccountTreeTableProps {
  rows: IAccountView[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}

const SELECT_KEYS = new Set(['Enter', ' ']);

/**
 * The chart as a tree (UC 4.1 bước 2): each row its code, name, level, type, balance,
 * "Được hạch toán", tracking, control level and status; "Riêng" and a lock where they apply. The
 * MISA column comes with UC 4.6 (story 11).
 */
export const AccountTreeTable = ({ rows, selectedId, onSelect }: IAccountTreeTableProps) => {
  const { t } = useTranslation('account');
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
          <GridHeaderCell type="number">{t('column.level')}</GridHeaderCell>
          <GridHeaderCell>{t('column.type')}</GridHeaderCell>
          <GridHeaderCell>{t('column.balanceNature')}</GridHeaderCell>
          <GridHeaderCell>{t('column.isPostable')}</GridHeaderCell>
          <GridHeaderCell>{t('column.tracking')}</GridHeaderCell>
          <GridHeaderCell>{t('column.manualControlLevel')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {getAccountTreeLines(rows, closedIds).map(({ row, kind, depth }) => (
          <GridRow
            key={row.id}
            className={styles.row}
            isSelected={row.id === selectedId}
            onClick={() => onSelect(row.id)}
            onKeyDown={(event) => handleKeyDown(event, row.id)}
            tabIndex={0}
          >
            <GridTreeCell
              isLocked={row.postingLocked}
              kind={kind}
              level={depth}
              lockLabel={t('badge.locked')}
              onToggle={() => toggle(row.id)}
              toggleLabel={row.code}
            >
              {row.code}
            </GridTreeCell>
            <GridCell>
              <span className={styles.codeCell}>
                {row.name}
                {row.isOwn ? <Badge variant="info">{t('badge.own')}</Badge> : null}
              </span>
            </GridCell>
            <GridCell type="number">{row.level}</GridCell>
            <GridCell>{t(`type.${row.type}`)}</GridCell>
            <GridCell>{row.balanceNature ? t(`balance.${row.balanceNature}`) : null}</GridCell>
            <GridCell>{row.isPostable ? t('filter.yes') : t('filter.no')}</GridCell>
            <GridCell>{getTrackingLabels(row, t).join(', ')}</GridCell>
            <GridCell>{t(`control.${row.manualControlLevel}`)}</GridCell>
            <GridCell type="status">
              <Badge variant={row.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`status.${row.status}`)}
              </Badge>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
