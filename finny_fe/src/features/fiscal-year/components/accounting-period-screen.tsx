import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Badge, Callout, Card, cn, useToast } from '@mindra-ui';

import {
  useFiscalYearPeriodsQuery,
  useFiscalYearQuery,
  usePeriodFilter,
  usePeriodPageParams,
  useSelectedPeriod,
} from '../hooks';
import { useFiscalYearErrorText } from '../use-fiscal-year-error-text';
import { usePeriodLedgerCheck } from '../use-period-actions';
import { AccountingPeriodTable } from './accounting-period-table';
import { FiscalYearBreadcrumb } from './fiscal-year-breadcrumb';
import { FiscalYearNotices } from './fiscal-year-notices';
import { LockStatusFilter } from './fiscal-year-status-filter';
import styles from './fiscal-year.module.css';
import { PeriodDialogs } from './period-dialogs';
import { PeriodIssuedNote } from './period-issued-note';

import type { IAccountingPeriodListItem, IFiscalYearDetail } from '@finny/shared';
import type { ReactNode } from 'react';

import type { TFiscalYearNotice } from '../schemas';
import type { TPeriodAction } from './accounting-period-table';
import type { IPeriodDialog } from './period-dialogs';

interface IAccountingPeriodScreenProps {
  /** The id of the year, from the address. */
  yearId: string;
  /** What the page that led here just did (UC 4.3 bước 7). */
  notices: readonly TFiscalYearNotice[];
  loading: ReactNode;
  notFound: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

interface IPeriodMismatch {
  notice: TFiscalYearNotice;
  periodId: string;
}

interface IPeriodListViewProps {
  year: IFiscalYearDetail;
  periods: IAccountingPeriodListItem[];
  arrivalNotices: readonly TFiscalYearNotice[];
}

/** The title, the filter, the list and the dialogs of its rows, once both reads are here. */
const PeriodListView = ({ year, periods, arrivalNotices }: IPeriodListViewProps) => {
  const { t } = useTranslation('fiscalYear');
  const company = useSessionQuery().data?.activeCompany;
  const [params, setParams] = usePeriodPageParams();
  const { selectedId, select } = useSelectedPeriod();
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<IPeriodDialog | null>(null);
  /** The last write that failed: gone with the next one that is done. */
  const [failure, setFailure] = useState<TFiscalYearNotice | null>(null);
  /** The periods whose books were changed outside Finny: each told until it matches again. */
  const [mismatches, setMismatches] = useState<readonly IPeriodMismatch[]>([]);
  const check = usePeriodLedgerCheck((periodId, notice) => {
    setMismatches((shown) => [
      ...shown.filter((mismatch) => mismatch.periodId !== periodId),
      ...(notice ? [{ notice, periodId }] : []),
    ]);
    if (!notice) setFailure(null);
  });
  const notices = [
    ...arrivalNotices,
    ...mismatches.map(({ notice }) => notice),
    ...(failure ? [failure] : []),
  ];

  // QT-93 a, c: the dialog closes, the toast says what was done, the row is selected.
  const handleDone = (
    period: IAccountingPeriodListItem,
    text: string,
    description?: string,
  ): void => {
    setDialog(null);
    setFailure(null);
    showToast(text, 'success', description);
    select(period);
  };
  // Khóa 5a (Figma 1475:266945): the dialog closes, the page says nothing changed.
  const handleFailed = (text: string): void => {
    setDialog(null);
    setFailure({ text, tone: 'destructive' });
  };
  const handleAction = (action: TPeriodAction, period: IAccountingPeriodListItem): void => {
    if (action === 'checkLedger') check.mutate(period.id);
    else setDialog({ action, period });
  };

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
      <div>
        <LockStatusFilter
          value={params.status}
          onChange={(status) => {
            void setParams({ status });
          }}
        />
      </div>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('period.cardTitle')}
          </h2>
          <span className={cn(styles.cardAside, 'mindra-text-sm-regular')}>
            {t('period.count', { count: year.periodCount })}
          </span>
        </div>
        <div className={styles.tableScroll}>
          <AccountingPeriodTable
            canWrite={company?.isActive !== false}
            checkingId={check.isPending ? (check.variables ?? null) : null}
            onAction={handleAction}
            periods={periods}
            selectedId={selectedId}
          />
        </div>
        {periods.length === 0 ? (
          <p className={cn(styles.empty, styles.muted, 'mindra-text-sm-regular')}>
            {t('period.empty')}
          </p>
        ) : null}
      </Card>
      <PeriodIssuedNote periods={periods} year={year} />
      <PeriodDialogs
        dialog={dialog}
        fiscalYear={year}
        onClose={() => setDialog(null)}
        onDone={handleDone}
        onFailed={handleFailed}
      />
    </div>
  );
};

/** "Danh mục › Năm và kỳ › 2027": the periods of one year (UC 4.3 bước 7, UC 4.4). */
export const AccountingPeriodScreen = ({
  yearId,
  notices,
  loading,
  notFound,
  renderError,
}: IAccountingPeriodScreenProps) => {
  const filter = usePeriodFilter();
  const yearQuery = useFiscalYearQuery(yearId);
  const periodsQuery = useFiscalYearPeriodsQuery(yearId, filter);
  const errorText = useFiscalYearErrorText();
  const error = yearQuery.error ?? periodsQuery.error;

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
  if (!yearQuery.data || !periodsQuery.data) return loading;
  return (
    <PeriodListView arrivalNotices={notices} periods={periodsQuery.data} year={yearQuery.data} />
  );
};
