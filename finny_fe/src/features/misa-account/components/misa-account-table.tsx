import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Badge,
  Button,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridSortHeaderCell,
} from '@mindra-ui';

import { MISA_ACCOUNT_COLUMNS } from '../config';
import styles from './misa-account.module.css';

import type { IMisaAccount } from '@finny/shared';

import type { TMisaAccountColumn, TSortDirection } from '../config';

/** QT-93 a: the row selected after a save is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

interface IMisaAccountTableProps {
  rows: IMisaAccount[];
  selectedId: string | null;
  sort: TMisaAccountColumn | null;
  direction: TSortDirection;
  onSort: (column: TMisaAccountColumn) => void;
  /** Left out: no "Sửa" (3c). */
  onEdit?: (row: IMisaAccount) => void;
}

/** The rows of one page in the six columns of Bảng 4.6 (Figma 750:24989), "Sửa" at the end. */
export const MisaAccountTable = ({
  rows,
  selectedId,
  sort,
  direction,
  onSort,
  onEdit,
}: IMisaAccountTableProps) => {
  const { t } = useTranslation('misaAccount');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {MISA_ACCOUNT_COLUMNS.map((column) => (
            <GridSortHeaderCell
              key={column}
              onSort={() => onSort(column)}
              sorted={sort === column ? direction : null}
            >
              {t(`column.${column}`)}
            </GridSortHeaderCell>
          ))}
          {onEdit ? <GridHeaderCell aria-label={t('column.actions')} /> : null}
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            ref={row.id === selectedId ? scrollIntoView : undefined}
            isSelected={row.id === selectedId}
          >
            <GridCell>{row.code}</GridCell>
            <GridCell className={styles.nameCell}>
              <span className={styles.nameText} title={row.name}>
                {row.name}
              </span>
            </GridCell>
            {row.finnyAccount ? (
              <GridCell>{row.finnyAccount.code}</GridCell>
            ) : (
              <GridCell type="status">
                <Badge variant="warning">{t('label.missing')}</Badge>
              </GridCell>
            )}
            <GridCell className={styles.nameCell}>
              <span className={styles.nameText} title={row.finnyAccount?.name}>
                {row.finnyAccount?.name}
              </span>
            </GridCell>
            <GridCell>{row.editedBy?.name}</GridCell>
            <GridCell>{row.editedAt ? formatVnDateTime(new Date(row.editedAt)) : null}</GridCell>
            {onEdit ? (
              <GridCell>
                <Button
                  aria-label={t('action.editRow', { code: row.code })}
                  onClick={() => onEdit(row)}
                  size="sm"
                  variant="link"
                >
                  {t('action.edit')}
                </Button>
              </GridCell>
            ) : null}
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
