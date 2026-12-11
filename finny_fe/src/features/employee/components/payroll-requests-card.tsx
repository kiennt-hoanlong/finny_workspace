import { useState } from 'react';

import { EPayrollRequestStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnDate } from '@/lib';
import {
  Badge,
  Card,
  CardHeader,
  CardTitle,
  cn,
  DataGrid,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Select,
  SelectOption,
} from '@mindra-ui';

import { usePayrollRequestsQuery } from '../use-payroll-requests';
import styles from './employee.module.css';

import type { TBadgeVariant } from '@mindra-ui';

const STATUS_VARIANTS = {
  [EPayrollRequestStatus.Pending]: 'warning',
  [EPayrollRequestStatus.Approved]: 'success',
  [EPayrollRequestStatus.Rejected]: 'destructive',
  [EPayrollRequestStatus.Withdrawn]: 'secondary',
} as const satisfies Record<EPayrollRequestStatus, TBadgeVariant>;

/**
 * "Đề nghị đổi tài khoản nhận lương" (step Đ5, Figma 736:295904): every request of the record, in
 * any state, numbers masked. The documents open with TASK-1148: only their names show.
 */
export const PayrollRequestsCard = ({ employeeId }: { employeeId: string }) => {
  const { t } = useTranslation('employee');
  const [status, setStatus] = useState<EPayrollRequestStatus | ''>('');
  const { data: rows } = usePayrollRequestsQuery(employeeId, status);

  return (
    <Card className={cn(styles.card, styles.wide)}>
      <CardHeader className={styles.cardHeader}>
        <CardTitle>{t('requests.title')}</CardTitle>
        <Select
          aria-label={t('requests.statusFilter')}
          onChange={(event) => setStatus(event.target.value as EPayrollRequestStatus | '')}
          value={status}
        >
          <SelectOption value="">
            {t('format.filterValue', { label: t('requests.statusFilter'), value: t('filter.all') })}
          </SelectOption>
          {Object.values(EPayrollRequestStatus).map((value) => (
            <SelectOption key={value} value={value}>
              {t('format.filterValue', {
                label: t('requests.statusFilter'),
                value: t(`requestStatus.${value}`),
              })}
            </SelectOption>
          ))}
        </Select>
      </CardHeader>
      {rows && rows.length > 0 ? (
        <DataGrid className={styles.table}>
          <GridHead>
            <GridRow>
              <GridHeaderCell>{t('requests.submittedAt')}</GridHeaderCell>
              <GridHeaderCell>{t('requests.kind')}</GridHeaderCell>
              <GridHeaderCell>{t('requests.newAccountNo')}</GridHeaderCell>
              <GridHeaderCell className={styles.wideOnly}>{t('requests.bank')}</GridHeaderCell>
              <GridHeaderCell className={styles.wideOnly}>
                {t('requests.submittedBy')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.wideOnly}>{t('requests.decidedBy')}</GridHeaderCell>
              <GridHeaderCell>{t('requests.status')}</GridHeaderCell>
              <GridHeaderCell className={styles.wideOnly}>
                {t('requests.rejectReason')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.wideOnly}>{t('requests.document')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {rows.map((row) => (
              <GridRow key={row.id}>
                <GridCell>{formatVnDate(new Date(row.submittedAt))}</GridCell>
                <GridCell>{t(`requestKind.${row.kind}`)}</GridCell>
                <GridCell>{row.newAccountNo}</GridCell>
                <GridCell className={styles.wideOnly}>{row.newBank?.name}</GridCell>
                <GridCell className={styles.wideOnly}>{row.submittedBy}</GridCell>
                <GridCell className={styles.wideOnly}>{row.decidedBy}</GridCell>
                <GridCell type="status">
                  <Badge variant={STATUS_VARIANTS[row.status]}>
                    {t(`requestStatus.${row.status}`)}
                  </Badge>
                </GridCell>
                <GridCell className={styles.wideOnly}>{row.rejectReason}</GridCell>
                <GridCell className={styles.wideOnly}>{row.documentName}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      ) : (
        <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('requests.empty')}</p>
      )}
    </Card>
  );
};
