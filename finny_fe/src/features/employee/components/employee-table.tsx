import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import {
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { getEmployeePath } from '../config';
import { EmployeeStatusBadge } from './employee-status-badge';
import styles from './employee.module.css';

import type { IEmployeeListRow } from '@finny/shared';

/**
 * Columns of Bảng 3.8; Figma 739:101223 leaves out the resignation date, the table keeps it. The
 * name opens the record. A tablet keeps the code, the name and the status.
 */
export const EmployeeTable = ({ rows }: { rows: IEmployeeListRow[] }) => {
  const { t } = useTranslation('employee');
  return (
    <DataGrid className={styles.table}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('column.fullName')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('column.department')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('column.jobTitle')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('column.manager')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('column.user')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('column.resignationDate')}</GridHeaderCell>
          <GridHeaderCell>{t('column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => (
          <GridRow key={row.id}>
            <GridCell>{row.code}</GridCell>
            <GridCell type="link">
              <Link className={styles.nameLink} to={getEmployeePath(row.id)}>
                {row.fullName}
              </Link>
            </GridCell>
            <GridCell className={styles.wideOnly}>{row.departmentName}</GridCell>
            <GridCell className={styles.wideOnly}>{row.jobTitle}</GridCell>
            <GridCell className={styles.wideOnly}>{row.manager?.name}</GridCell>
            <GridCell className={styles.wideOnly}>{row.userEmail}</GridCell>
            <GridCell className={styles.wideOnly}>
              {row.resignationDate ? formatIsoAsVnDate(row.resignationDate) : null}
            </GridCell>
            <GridCell type="status">
              <EmployeeStatusBadge status={row.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
