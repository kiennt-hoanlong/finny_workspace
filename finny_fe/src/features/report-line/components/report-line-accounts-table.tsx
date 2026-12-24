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

import styles from './report-line.module.css';

import type { IReportLineAccount } from '@finny/shared';

import type { TReportLineActions } from '../use-report-line-actions';

interface IReportLineAccountsTableProps {
  rows: IReportLineAccount[];
  actions: TReportLineActions;
  canUpdate: boolean;
  canDelete: boolean;
}

/** The accounts of a line (Bảng 4.5; Figma 383:895), "Sửa" and "Xóa" with their cells. */
export const ReportLineAccountsTable = ({
  rows,
  actions,
  canUpdate,
  canDelete,
}: IReportLineAccountsTableProps) => {
  const { t } = useTranslation('reportLine');
  const hasContraAccount = rows.some(({ contraAccount }) => contraAccount !== null);
  const hasActions = canUpdate || canDelete;

  return (
    <div className={styles.tableScroll}>
      <DataGrid>
        <GridHead>
          <GridRow>
            <GridHeaderCell>{t('column.account')}</GridHeaderCell>
            <GridHeaderCell>{t('column.method')}</GridHeaderCell>
            {hasContraAccount ? <GridHeaderCell>{t('column.contraAccount')}</GridHeaderCell> : null}
            <GridHeaderCell>{t('column.sign')}</GridHeaderCell>
            <GridHeaderCell>{t('column.term')}</GridHeaderCell>
            <GridHeaderCell>{t('column.origin')}</GridHeaderCell>
            {hasActions ? <GridHeaderCell>{t('column.actions')}</GridHeaderCell> : null}
          </GridRow>
        </GridHead>
        <GridBody>
          {rows.map((row) => (
            <GridRow key={row.id}>
              <GridCell>
                {row.account ? (
                  <span title={row.account.name}>{row.account.code}</span>
                ) : (
                  t('accounts.cashAccounts')
                )}
              </GridCell>
              <GridCell>{t(`method.${row.method}`)}</GridCell>
              {hasContraAccount ? <GridCell>{row.contraAccount?.code}</GridCell> : null}
              <GridCell>{t(`sign.${row.sign}`)}</GridCell>
              <GridCell>{t(`term.${row.term}`)}</GridCell>
              <GridCell type="status">
                <Badge variant={row.isSeeded ? 'secondary' : 'outline'}>
                  {t(row.isSeeded ? 'badge.seeded' : 'badge.custom')}
                </Badge>
              </GridCell>
              {hasActions ? (
                <GridCell>
                  <span className={styles.rowActions}>
                    {canUpdate ? (
                      <Button onClick={() => actions.handleEdit(row)} size="sm" variant="ghost">
                        {t('action.edit')}
                      </Button>
                    ) : null}
                    {canDelete ? (
                      <Button onClick={() => actions.handleDelete(row)} size="sm" variant="ghost">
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
    </div>
  );
};
