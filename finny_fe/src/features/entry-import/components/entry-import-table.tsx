import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { entryImportPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatImportMonths } from '../format';
import { EntryImportStatusBadge } from './entry-import-status-badge';
import styles from './entry-import-table.module.css';

import type { IEntryImport } from '@finny/shared';
import type { MouseEvent } from 'react';

interface IEntryImportTableProps {
  imports: IEntryImport[];
  className?: string;
}

/** The row would open the import a second time. */
const keepFromRow = (event: MouseEvent): void => event.stopPropagation();

/**
 * "Các lần nhập" of design 4.17 bước 1 from a tablet up: the file, the months in it, who took it
 * in and when, how many entries it holds and the status. The whole row opens the import; the file
 * name is the link the keyboard and screen readers go by.
 */
export const EntryImportTable = ({ imports, className }: IEntryImportTableProps) => {
  const { t } = useTranslation('entryImport');
  const navigate = useNavigate();

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('list.column.file')}</GridHeaderCell>
          <GridHeaderCell className={styles.months}>{t('list.column.months')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.uploader, styles.wideOnly)}>
            {t('list.column.uploader')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.time}>{t('list.column.time')}</GridHeaderCell>
          <GridHeaderCell className={styles.entries} type="number">
            {t('list.column.entries')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.status}>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {imports.map((item) => {
          const path = entryImportPath(item.id);
          const open = (): void => {
            void navigate(path);
          };
          return (
            <GridRow key={item.id} onClick={open}>
              <GridCell>
                <Link
                  aria-label={t('list.open', { fileName: item.fileName })}
                  className={styles.open}
                  onClick={keepFromRow}
                  to={path}
                >
                  {item.fileName}
                </Link>
              </GridCell>
              <GridCell>{formatImportMonths(item)}</GridCell>
              <GridCell className={styles.wideOnly}>{item.createdBy.name}</GridCell>
              <GridCell>{formatVnDateTime(new Date(item.createdAt))}</GridCell>
              <GridCell type="number">{formatVnNumber(item.entryCount, 0)}</GridCell>
              <GridCell type="status">
                <EntryImportStatusBadge status={item.status} />
              </GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
