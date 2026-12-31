import { useTranslation } from 'react-i18next';

import {
  Card,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import styles from './audit-log.module.css';

import type { IAuditValueRow, TAuditValue } from '@finny/shared';

/**
 * "Giá trị trước, giá trị sau" of a line (UC-02 step 5; Figma 1667:211141): one row a field, the
 * fields that changed highlighted and said so in words. A line "Thêm" has an empty column before,
 * a line "Xóa" an empty one after (A2).
 */
export const AuditValueTable = ({ rows }: { rows: IAuditValueRow[] }) => {
  const { t } = useTranslation('auditLog');
  const titleId = 'audit-values-title';

  const show = (value: TAuditValue): string => {
    if (value === null) return '';
    if (typeof value === 'boolean') return t(value ? 'values.yes' : 'values.no');
    // As stored: a year or a rate must not be grouped or rounded.
    return String(value);
  };

  return (
    <Card aria-labelledby={titleId} className={styles.valuesCard} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardHeading, 'mindra-text-base-semibold')} id={titleId}>
          {t('values.title')}
        </h2>
        <p className={cn(styles.cardNote, 'mindra-text-sm-regular')}>{t('values.legend')}</p>
      </div>
      <div className={styles.tableScroll}>
        <DataGrid className={styles.table}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('values.field')}</GridHeaderCell>
              <GridHeaderCell>{t('values.before')}</GridHeaderCell>
              <GridHeaderCell>{t('values.after')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {rows.map((row) => (
              <GridRow
                key={row.key}
                className={cn(row.isChanged && styles.changed)}
                data-changed={row.isChanged ? 'true' : undefined}
              >
                <GridCell>
                  {row.key}
                  {row.isChanged ? (
                    <span className={styles.srOnly}> {t('values.changed')}</span>
                  ) : null}
                </GridCell>
                <GridCell className={styles.value}>{show(row.before)}</GridCell>
                <GridCell className={styles.value}>{show(row.after)}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
    </Card>
  );
};
