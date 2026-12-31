import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { getPartnerCodeChangePath } from '@/features/partner';
import { formatVnDateTime } from '@/lib';
import {
  Badge,
  Button,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridPagination,
  GridRow,
} from '@mindra-ui';

import { EPendingApprovalKind } from '../config';
import { getApprovalPage } from '../pending-approval-view';
import { usePendingApprovalParams } from '../search-params';
import styles from './pending-approval.module.css';

import type { TPendingApproval } from '../types';

interface IPendingApprovalsTableProps {
  /** Every request the filters keep; the table shows a page of them. */
  rows: TPendingApproval[];
  /** A payroll request is decided in a dialog, a code change on its own page. */
  onOpenPayroll: (requestId: string) => void;
}

/** The requests waiting (Figma 739:84235), 50 a page (Bảng 3.8). */
export const PendingApprovalsTable = ({ rows, onOpenPayroll }: IPendingApprovalsTableProps) => {
  const { t } = useTranslation(['pendingApproval', 'common']);
  const [params, setParams] = usePendingApprovalParams();
  const { page, items } = getApprovalPage(rows, params.page);

  const renderContent = (row: TPendingApproval) =>
    row.kind === EPendingApprovalKind.PayrollAccount ? (
      <span className={styles.payrollContent}>
        <Button className={styles.link} onClick={() => onOpenPayroll(row.id)} variant="link">
          {t('payrollContent', { code: row.employee.code, name: row.employee.name })}
        </Button>
        {row.isMissingFile ? <Badge variant="warning">{t('missingFile')}</Badge> : null}
      </span>
    ) : (
      <Link className={styles.link} to={getPartnerCodeChangePath(row.id)}>
        {t('codeChangeContent', {
          oldCode: row.oldCode,
          newCode: row.newCode,
          partner: row.partnerName,
        })}
      </Link>
    );

  return (
    <>
      <DataGrid className={styles.table}>
        <GridHead>
          <GridRow>
            <GridHeaderCell>{t('kind')}</GridHeaderCell>
            <GridHeaderCell>{t('company')}</GridHeaderCell>
            <GridHeaderCell className={styles.wideOnly}>{t('submittedBy')}</GridHeaderCell>
            <GridHeaderCell>{t('submittedAt')}</GridHeaderCell>
            <GridHeaderCell className={styles.wideOnly} type="number">
              {t('daysWaiting')}
            </GridHeaderCell>
            <GridHeaderCell>{t('content')}</GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {items.map((row) => (
            <GridRow key={`${row.kind}:${row.id}`}>
              <GridCell>{t(`kindName.${row.kind}`)}</GridCell>
              <GridCell>
                <span className={styles.company}>
                  {row.company.name}
                  {row.company.isActive ? null : (
                    <Badge variant="secondary">{t('company.inactive', { ns: 'common' })}</Badge>
                  )}
                </span>
              </GridCell>
              <GridCell className={styles.wideOnly}>{row.submittedBy}</GridCell>
              <GridCell>{formatVnDateTime(row.submittedAt)}</GridCell>
              <GridCell className={styles.wideOnly} type="number">
                {row.daysWaiting}
              </GridCell>
              <GridCell type="link">{renderContent(row)}</GridCell>
            </GridRow>
          ))}
        </GridBody>
      </DataGrid>
      <GridPagination
        page={page}
        pageSize={ADMIN_LIST_PAGE_SIZE}
        total={rows.length}
        totalText={t('pagination.total', { total: formatVnNumber(rows.length, 0) })}
        labels={{
          first: t('pagination.first'),
          previous: t('pagination.previous'),
          next: t('pagination.next'),
          last: t('pagination.last'),
          pageSize: t('pagination.pageSize'),
        }}
        onPageChange={(next) => {
          void setParams({ page: next });
        }}
      />
    </>
  );
};
