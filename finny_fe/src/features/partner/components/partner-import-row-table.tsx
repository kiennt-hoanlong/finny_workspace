import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatPartnerImportReason, formatPartnerImportSuggestions } from '../import-format';
import { PartnerImportResultBadge } from './partner-import-badges';
import styles from './partner-import-row-table.module.css';

import type { IPartnerImportRow } from '@finny/shared';

interface IPartnerImportRowTableProps {
  rows: IPartnerImportRow[];
  className?: string;
}

/** Rows of an import that were not written, from a tablet up (design 4.6, step 1). */
export const PartnerImportRowTable = ({ rows, className }: IPartnerImportRowTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.row} type="number">
            {t('import.rows.column.row')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.code}>{t('import.rows.column.code')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.name, styles.wideOnly)}>
            {t('import.rows.column.name')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.result}>
            {t('import.rows.column.result')}
          </GridHeaderCell>
          <GridHeaderCell>{t('import.rows.column.reason')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.suggestion, styles.wideOnly)}>
            {t('import.rows.column.suggestion')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => {
          const reason = formatPartnerImportReason(row, t);
          const suggestion = formatPartnerImportSuggestions(row.suggestions, t);
          return (
            <GridRow key={row.id}>
              <GridCell type="number">{row.rowNumber}</GridCell>
              <GridCell title={row.cells.code}>{row.cells.code}</GridCell>
              <GridCell className={styles.wideOnly} title={row.cells.name}>
                {row.cells.name}
              </GridCell>
              <GridCell type="status">
                {row.result ? <PartnerImportResultBadge result={row.result} /> : null}
              </GridCell>
              <GridCell className={styles.wrap}>{reason}</GridCell>
              <GridCell className={cn(styles.wrap, styles.wideOnly)}>{suggestion}</GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
