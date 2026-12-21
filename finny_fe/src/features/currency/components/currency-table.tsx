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

import styles from './currency.module.css';

import type { ICurrency } from '@finny/shared';

interface ICurrencyTableProps {
  rows: ICurrency[];
  selectedCode: string | null;
  /** Each button shows with its cell of FIN-02 at an active company (QT-63, QT-16.2). */
  canUpdate: boolean;
  canDelete: boolean;
  isReactivating: boolean;
  onEdit: (currency: ICurrency) => void;
  onDeactivate: (currency: ICurrency) => void;
  onReactivate: (currency: ICurrency) => void;
  onDelete: (currency: ICurrency) => void;
}

/**
 * The currencies (UC 4.13 bước 1, issue #24 phần A1): code, name, decimals, base currency and
 * status, an inactive one with its badge, and "Sửa", "Ngừng dùng" or "Dùng lại", "Xóa" at the end.
 */
export const CurrencyTable = ({
  rows,
  selectedCode,
  canUpdate,
  canDelete,
  isReactivating,
  onEdit,
  onDeactivate,
  onReactivate,
  onDelete,
}: ICurrencyTableProps) => {
  const { t } = useTranslation('currency');

  const renderStatusAction = (row: ICurrency) =>
    row.status === ECatalogStatus.Active ? (
      <Button onClick={() => onDeactivate(row)} size="sm" variant="outline">
        {t('action.deactivate')}
      </Button>
    ) : (
      <Button
        disabled={isReactivating}
        onClick={() => onReactivate(row)}
        size="sm"
        variant="outline"
      >
        {t('action.reactivate')}
      </Button>
    );

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('column.name')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('column.decimals')}</GridHeaderCell>
          <GridHeaderCell>{t('column.isBase')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
          <GridHeaderCell>{t('column.actions')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow key={row.code} isSelected={row.code === selectedCode}>
            <GridCell>{row.code}</GridCell>
            <GridCell>{row.name}</GridCell>
            <GridCell type="number">{row.decimals}</GridCell>
            <GridCell>{row.isBase ? t('yes') : t('no')}</GridCell>
            <GridCell type="status">
              <Badge variant={row.status === ECatalogStatus.Active ? 'success' : 'secondary'}>
                {t(`status.${row.status}`)}
              </Badge>
            </GridCell>
            <GridCell>
              <span className={styles.rowActions}>
                {canUpdate ? (
                  <Button onClick={() => onEdit(row)} size="sm" variant="outline">
                    {t('action.edit')}
                  </Button>
                ) : null}
                {canDelete ? renderStatusAction(row) : null}
                {canDelete ? (
                  <Button onClick={() => onDelete(row)} size="sm" variant="outline">
                    {t('action.delete')}
                  </Button>
                ) : null}
              </span>
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
