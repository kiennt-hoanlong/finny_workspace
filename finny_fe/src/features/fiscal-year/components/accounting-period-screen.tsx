import { ELockStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatVnDateTime, isApiError } from '@/lib';
import {
  Badge,
  Callout,
  Card,
  cn,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { useFiscalYearPeriodsQuery, useFiscalYearQuery } from '../hooks';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { FiscalYearBreadcrumb } from './fiscal-year-breadcrumb';
import { FiscalYearNotices } from './fiscal-year-notices';
import styles from './fiscal-year.module.css';

import type { IAccountingPeriodView } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TFiscalYearNotice } from '../schemas';

interface IAccountingPeriodScreenProps {
  /** The id of the year, from the address. */
  yearId: string;
  /** What the page that led here just did (UC 4.3 bước 7). */
  notices: readonly TFiscalYearNotice[];
  loading: ReactNode;
  notFound: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/**
 * The periods of a year, to read (Figma 752:24732). A period locked from the start has nobody
 * who locked it (QT-14.1 c) and says why in "Ghi chú" (issue #16). Locking and reopening come with UC 4.4.
 */
const AccountingPeriodTable = ({ periods }: { periods: IAccountingPeriodView[] }) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell type="number">{t('period.number')}</GridHeaderCell>
          <GridHeaderCell>{t('period.startDate')}</GridHeaderCell>
          <GridHeaderCell>{t('period.endDate')}</GridHeaderCell>
          <GridHeaderCell>{t('period.status')}</GridHeaderCell>
          <GridHeaderCell>{t('period.lockedBy')}</GridHeaderCell>
          <GridHeaderCell>{t('period.lockedAt')}</GridHeaderCell>
          <GridHeaderCell>{t('period.note')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {periods.map((period) => (
          <GridRow key={period.id}>
            <GridCell type="number">{period.number}</GridCell>
            <GridCell>{formatIsoAsVnDate(period.startDate)}</GridCell>
            <GridCell>{formatIsoAsVnDate(period.endDate)}</GridCell>
            <GridCell type="status">
              <Badge variant={period.status === ELockStatus.Open ? 'success' : 'secondary'}>
                {t(`status.${period.status}`)}
              </Badge>
            </GridCell>
            <GridCell>{period.lockedByName}</GridCell>
            <GridCell>
              {period.lockedAt ? formatVnDateTime(new Date(period.lockedAt)) : null}
            </GridCell>
            <GridCell>{period.isPreLocked ? t('period.preLockedNote') : null}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};

/** "Danh mục › Năm và kỳ › 2027": the periods of one year (UC 4.3 bước 7). */
export const AccountingPeriodScreen = ({
  yearId,
  notices,
  loading,
  notFound,
  renderError,
}: IAccountingPeriodScreenProps) => {
  const { t } = useTranslation('fiscalYear');
  const company = useSessionQuery().data?.activeCompany;
  const yearQuery = useFiscalYearQuery(yearId);
  const periodsQuery = useFiscalYearPeriodsQuery(yearId);
  const errorText = useFiscalYearErrorText();
  const error = yearQuery.error ?? periodsQuery.error;
  const year = yearQuery.data;
  const periods = periodsQuery.data;

  if (error) {
    if (isApiError(error, 404)) return notFound;
    if (isApiError(error, 403)) return <Callout title={errorText(error)} tone="destructive" />;
    const handleRetry = (): void => {
      void yearQuery.refetch();
      void periodsQuery.refetch();
    };
    return renderError({
      onRetry: handleRetry,
      requestId: isApiError(error) ? error.requestId : undefined,
    });
  }
  if (!year || !periods) return loading;

  return (
    <div className={styles.screen}>
      <FiscalYearBreadcrumb year={year.year} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {t('period.title', { year: year.year })}
        </h1>
        {company ? <Badge variant="secondary">{company.name}</Badge> : null}
      </header>
      <FiscalYearNotices notices={notices} />
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('period.cardTitle')}
          </h2>
          <span className={cn(styles.cardAside, 'mindra-text-sm-regular')}>
            {t('period.count', { count: periods.length })}
          </span>
        </div>
        <div className={styles.tableScroll}>
          <AccountingPeriodTable periods={periods} />
        </div>
      </Card>
    </div>
  );
};
