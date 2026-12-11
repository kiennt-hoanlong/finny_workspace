import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardHeader,
  CardTitle,
  cn,
  DataGrid,
  Field,
  FieldLabel,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
  Select,
  SelectOption,
  Skeleton,
} from '@mindra-ui';

import { usePendingApprovalsQuery } from '../use-payroll-requests';
import { ApprovalDialog } from './approval-dialog';
import styles from './employee.module.css';

/**
 * "Đề nghị chờ tôi duyệt" (Figma 739:84235): the requests waiting for the caller's fixed role,
 * oldest first; a row opens the approval dialog. Only payroll account requests exist here: the
 * partner code changes of FIN-03 come with their own story.
 */
export const PendingApprovals = () => {
  const { t } = useTranslation('employee');
  const { data: rows, error } = usePendingApprovalsQuery();
  const [companyId, setCompanyId] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (error) throw error;
  if (!rows) return <Skeleton aria-busy="true" className={styles.empty} />;

  const companies = [...new Map(rows.map(({ company }) => [company.id, company])).values()];
  const shown = companyId ? rows.filter(({ company }) => company.id === companyId) : rows;

  return (
    <>
      <header className={styles.recordHeader}>
        <h1 className="mindra-text-xl-semibold">{t('pendingApprovals.title')}</h1>
        {rows.length > 0 ? (
          <Badge variant="warning">{t('pendingApprovals.count', { count: rows.length })}</Badge>
        ) : null}
      </header>
      <p className={cn(styles.muted, 'mindra-text-sm-regular')}>
        {t('pendingApprovals.description')}
      </p>
      {notice ? <Callout title={notice} tone="success" /> : null}
      <div className={styles.toolbar}>
        <Field className={styles.filterField}>
          <FieldLabel htmlFor="approvals-kind">{t('pendingApprovals.filterKind')}</FieldLabel>
          <Select className={styles.filter} defaultValue="" id="approvals-kind">
            <SelectOption value="">{t('filter.all')}</SelectOption>
          </Select>
        </Field>
        <Field className={styles.filterField}>
          <FieldLabel htmlFor="approvals-company">{t('pendingApprovals.filterCompany')}</FieldLabel>
          <Select
            className={styles.filter}
            id="approvals-company"
            onChange={(event) => setCompanyId(event.target.value)}
            value={companyId}
          >
            <SelectOption value="">{t('filter.all')}</SelectOption>
            {companies.map(({ id, name }) => (
              <SelectOption key={id} value={id}>
                {name}
              </SelectOption>
            ))}
          </Select>
        </Field>
      </div>
      <Card className={styles.listCard}>
        <CardHeader className={styles.cardHeader}>
          <CardTitle>{t('pendingApprovals.listTitle')}</CardTitle>
          <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t('pendingApprovals.oldestFirst')}
          </span>
        </CardHeader>
        {shown.length > 0 ? (
          <DataGrid className={styles.table}>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('pendingApprovals.kind')}</GridHeaderCell>
                <GridHeaderCell>{t('pendingApprovals.company')}</GridHeaderCell>
                <GridHeaderCell className={styles.wideOnly}>
                  {t('pendingApprovals.submittedBy')}
                </GridHeaderCell>
                <GridHeaderCell>{t('pendingApprovals.submittedAt')}</GridHeaderCell>
                <GridHeaderCell className={styles.wideOnly}>
                  {t('pendingApprovals.daysWaiting')}
                </GridHeaderCell>
                <GridHeaderCell>{t('pendingApprovals.content')}</GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>
              {shown.map((row) => (
                <GridRow key={row.id}>
                  <GridCell>{t('pendingApprovals.kindLabel')}</GridCell>
                  <GridCell>{row.company.name}</GridCell>
                  <GridCell className={styles.wideOnly}>{row.submittedBy}</GridCell>
                  <GridCell>{formatVnDateTime(new Date(row.submittedAt))}</GridCell>
                  <GridCell className={styles.wideOnly}>{row.daysWaiting}</GridCell>
                  <GridCell type="link">
                    <Button
                      className={styles.nameLink}
                      onClick={() => setOpenId(row.id)}
                      type="button"
                      variant="link"
                    >
                      {t('format.recordName', { code: row.employee.code, name: row.employee.name })}
                    </Button>
                  </GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {t('pendingApprovals.empty')}
          </p>
        )}
      </Card>
      <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('pendingApprovals.hint')}</p>
      {openId ? (
        <ApprovalDialog
          onClose={() => setOpenId(null)}
          requestId={openId}
          onDecided={(text) => {
            setOpenId(null);
            setNotice(text);
          }}
        />
      ) : null}
    </>
  );
};
