import { ELockStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Badge,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { getBaseRegimeKey, isFsFileMissing } from '../fiscal-year-view';
import { FiscalYearRowActions } from './fiscal-year-row-actions';
import styles from './fiscal-year.module.css';

import type { IFiscalYearDetail } from '@finny/shared';
import type { KeyboardEvent } from 'react';

interface IFiscalYearTableProps {
  rows: IFiscalYearDetail[];
  selectedId: string | null;
  /** Each button shows with its cell of FIN-02 at an active company (QT-63, QT-16.2). */
  canUpdate: boolean;
  canDelete: boolean;
  /** An inactive company is only read (FIN-01 QT-16.2): no withdrawal. */
  canWrite: boolean;
  onOpen: (year: IFiscalYearDetail) => void;
  onEdit: (year: IFiscalYearDetail) => void;
  onDelete: (year: IFiscalYearDetail) => void;
  /** 4.3 3c: the requester withdraws the change of the issue date waiting for the CEO. */
  onWithdraw: (year: IFiscalYearDetail) => void;
}

const OPEN_KEYS = new Set(['Enter', ' ']);

/**
 * The years of the working company (UC 4.3 bước 1; Figma 752:25603): year, dates, the two
 * accounting regimes, status with "Thiếu tệp" (3e), periods locked out of all, and "Sửa", "Xóa"
 * at the end of the row (issue #11). A press on the row opens its periods.
 */
export const FiscalYearTable = ({
  rows,
  selectedId,
  canUpdate,
  canDelete,
  canWrite,
  onOpen,
  onEdit,
  onDelete,
  onWithdraw,
}: IFiscalYearTableProps) => {
  const { t } = useTranslation('fiscalYear');

  const handleKeyDown = (
    event: KeyboardEvent<HTMLTableRowElement>,
    row: IFiscalYearDetail,
  ): void => {
    if (event.target !== event.currentTarget || !OPEN_KEYS.has(event.key)) return;
    event.preventDefault();
    onOpen(row);
  };

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.year')}</GridHeaderCell>
          <GridHeaderCell>{t('column.startDate')}</GridHeaderCell>
          <GridHeaderCell>{t('column.endDate')}</GridHeaderCell>
          <GridHeaderCell>{t('column.baseRegime')}</GridHeaderCell>
          <GridHeaderCell>{t('column.misaRegime')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('column.lockedPeriods')}</GridHeaderCell>
          <GridHeaderCell>{t('column.actions')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow
            key={row.id}
            className={styles.row}
            isSelected={row.id === selectedId}
            onClick={() => onOpen(row)}
            onKeyDown={(event) => handleKeyDown(event, row)}
            tabIndex={0}
          >
            <GridCell>{row.year}</GridCell>
            <GridCell>{formatIsoAsVnDate(row.startDate)}</GridCell>
            <GridCell>{formatIsoAsVnDate(row.endDate)}</GridCell>
            <GridCell>{t(getBaseRegimeKey(row.startDate))}</GridCell>
            <GridCell>{t('regime')}</GridCell>
            <GridCell type="status">
              <span className={styles.statusCell}>
                <Badge variant={row.status === ELockStatus.Open ? 'success' : 'secondary'}>
                  {t(`status.${row.status}`)}
                </Badge>
                {isFsFileMissing(row) ? (
                  <Badge variant="warning">{t('badge.missingFile')}</Badge>
                ) : null}
              </span>
            </GridCell>
            <GridCell type="number">
              {t('lockedPeriods', { locked: row.lockedPeriodCount, total: row.periodCount })}
            </GridCell>
            <GridCell>
              <FiscalYearRowActions
                canDelete={canDelete}
                canUpdate={canUpdate}
                canWrite={canWrite}
                onDelete={onDelete}
                onEdit={onEdit}
                onWithdraw={onWithdraw}
                year={row}
              />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
