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

import { composeRefText, composeUpdatedText } from '../cash-flow-mapping-view';
import { MAPPING_SORT_KEYS } from '../search-params';
import { CashFlowMappingSortHeader } from './cash-flow-mapping-sort-header';
import styles from './cash-flow-mapping.module.css';

import type { ICashFlowMapping } from '@finny/shared';

/** QT-93 a: the row selected after a write or by a link is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

interface ICashFlowMappingTableProps {
  rows: ICashFlowMapping[];
  selectedId: string | null;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (row: ICashFlowMapping) => void;
  onDelete: (row: ICashFlowMapping) => void;
}

/**
 * The rows (4.19 bước 1; Figma 757:32430), "Sửa" and "Xóa" with their cells. A preloaded row has no
 * "Xóa" (QT-90 e).
 */
export const CashFlowMappingTable = ({
  rows,
  selectedId,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: ICashFlowMappingTableProps) => {
  const { t } = useTranslation('cashFlowMapping');
  const hasActions = canUpdate || canDelete;

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {MAPPING_SORT_KEYS.map((column) => (
            <CashFlowMappingSortHeader key={column} column={column} />
          ))}
          {hasActions ? <GridHeaderCell>{t('column.actions')}</GridHeaderCell> : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            ref={row.id === selectedId ? scrollIntoView : undefined}
            isSelected={row.id === selectedId}
          >
            <GridCell>{t(`direction.${row.direction}`)}</GridCell>
            <GridCell>
              <span title={row.contraAccount.name}>{row.contraAccount.code}</span>
            </GridCell>
            <GridCell>
              {row.sampleEntry ? (
                <span title={row.sampleEntry.name}>{row.sampleEntry.code}</span>
              ) : null}
            </GridCell>
            <GridCell>
              <span className={styles.wrapped}>
                {row.indicator ? composeRefText(row.indicator) : t('target.excluded')}
              </span>
            </GridCell>
            <GridCell type="status">
              <Badge variant={row.isSeeded ? 'secondary' : 'outline'}>
                {t(row.isSeeded ? 'badge.seeded' : 'badge.custom')}
              </Badge>
            </GridCell>
            <GridCell>{composeUpdatedText(row)}</GridCell>
            {hasActions ? (
              <GridCell>
                <span className={styles.rowActions}>
                  {canUpdate ? (
                    <Button onClick={() => onEdit(row)} size="sm" variant="ghost">
                      {t('action.edit')}
                    </Button>
                  ) : null}
                  {canDelete && !row.isSeeded ? (
                    <Button onClick={() => onDelete(row)} size="sm" variant="ghost">
                      {t('action.delete')}
                    </Button>
                  ) : null}
                </span>
              </GridCell>
            ) : null}
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
