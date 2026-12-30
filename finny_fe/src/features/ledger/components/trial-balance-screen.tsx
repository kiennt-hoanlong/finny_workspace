import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { formatMonthRange, toVersionAsk, useAccountingOverviewQuery } from '@/features/journal';
import { BookEmptyState, BooksVersionSelect } from '@/features/journal-book';
import { Button, Card, cn, Switch } from '@mindra-ui';

import { useTrialBalanceExport, useTrialBalanceQuery } from '../hooks';
import {
  isPeriodRangeOrdered,
  resolvePeriodRange,
  trialBalanceSearchParams,
} from '../search-params';
import { useExportErrorToast } from '../use-export-error-toast';
import { CurrencySelect, PeriodRangeSelects } from './balance-filter-fields';
import { BalancesFrame } from './balances-frame';
import styles from './balances.module.css';
import { LedgerFailure } from './ledger-failure';
import { TrialBalancePrintButton } from './trial-balance-print';
import { TrialBalanceTable } from './trial-balance-table';

import type { EBooksVersion, IAccountingOverview, ITrialBalanceQuery } from '@finny/shared';

import type { IPeriodRange } from '../search-params';
import type { ILedgerScreenSlots } from './ledger-failure';

interface ITrialBalanceCardProps extends ILedgerScreenSlots {
  query: ITrialBalanceQuery;
  range: IPeriodRange;
  version: EBooksVersion;
}

/** The card of the table: its title, what the figures are, then the rows once they are here. */
const TrialBalanceCard = ({
  query,
  range,
  version,
  loading,
  renderError,
}: ITrialBalanceCardProps) => {
  const { t } = useTranslation('ledger');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const balance = useTrialBalanceQuery(query);

  if (balance.isPending) return loading;
  if (balance.isError) {
    const handleRetry = (): void => {
      void balance.refetch();
    };
    return <LedgerFailure error={balance.error} onRetry={handleRetry} renderError={renderError} />;
  }
  return (
    <Card aria-busy={balance.isPlaceholderData} className={styles.card}>
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-sm-semibold')}>
          {t('trialBalance.title')}
        </h2>
        <p className={cn(styles.cardNote, 'mindra-text-xs-regular')}>
          {query.includeZero ? t('trialBalance.noteWithZero') : t('trialBalance.note')}
        </p>
      </div>
      {balance.data.rows.length === 0 ? (
        <BookEmptyState
          description={query.includeZero ? undefined : t('trialBalance.emptyHint')}
          icon="document"
          title={t('balances.empty', { company })}
        />
      ) : (
        <div className={cn(styles.tableScroll, balance.isPlaceholderData && styles.stale)}>
          <TrialBalanceTable balance={balance.data} range={range} version={version} />
        </div>
      )}
    </Card>
  );
};

interface ITrialBalanceViewProps extends ILedgerScreenSlots {
  overview: IAccountingOverview;
}

/** The page once the periods of the company are known. */
const TrialBalanceView = ({ overview, loading, renderError }: ITrialBalanceViewProps) => {
  const { t } = useTranslation('ledger');
  const [params, setParams] = useQueryStates(trialBalanceSearchParams);
  const range = resolvePeriodRange(overview.periods, overview.currentPeriodId, params);
  const exporter = useTrialBalanceExport();
  useExportErrorToast(exporter);
  const query: ITrialBalanceQuery | null =
    range && isPeriodRangeOrdered(range)
      ? {
          fromPeriodId: range.from.id,
          toPeriodId: range.to.id,
          ...(params.zero ? { includeZero: true } : {}),
          ...toVersionAsk(params.version),
        }
      : null;

  return (
    <BalancesFrame
      range={range}
      version={params.version}
      actions={
        <>
          <TrialBalancePrintButton query={query} />
          <Button
            disabled={query === null || exporter.isExporting}
            onClick={() => query && exporter.start(query)}
            variant="outline"
          >
            {t('action.export')}
          </Button>
        </>
      }
      scope={
        range && query
          ? t('balances.scope', {
              period: formatMonthRange(range.from.startDate, range.to.startDate),
            })
          : undefined
      }
    >
      {range ? (
        <>
          <div className={styles.filters}>
            <BooksVersionSelect
              className={styles.versionSelect}
              value={params.version}
              onVersionChange={(version) => {
                void setParams({ version });
              }}
            />
            <PeriodRangeSelects
              isInline
              periods={overview.periods}
              range={range}
              onChange={(next) => {
                void setParams(next);
              }}
            />
            <CurrencySelect isInline />
          </div>
          <label className={cn(styles.switchRow, 'mindra-text-sm-regular')}>
            <Switch
              checked={params.zero}
              onChange={(event) => {
                void setParams({ zero: event.target.checked });
              }}
            />
            {t('trialBalance.includeZero')}
          </label>
          {query ? (
            <TrialBalanceCard
              loading={loading}
              query={query}
              range={range}
              renderError={renderError}
              version={params.version}
            />
          ) : null}
        </>
      ) : (
        <Card className={styles.card}>
          <BookEmptyState
            description={t('balances.noPeriodHint')}
            icon="document"
            title={t('balances.noPeriodTitle')}
          />
        </Card>
      )}
    </BalancesFrame>
  );
};

/**
 * "Kế toán › Số dư", tab "Bảng cân đối số phát sinh" (UC 4.8 bước 1 to 4; Figma 736:337366). The
 * periods come from the address, the current one when it names none; given the wrong way round they
 * show no table (1a). A refusal of the backend shows the sentence of FIN-13 mục 2.1 in the page's
 * place.
 */
export const TrialBalanceScreen = ({ loading, renderError }: ILedgerScreenSlots) => {
  const overview = useAccountingOverviewQuery();

  if (overview.isPending) return loading;
  if (overview.isError) {
    const handleRetry = (): void => {
      void overview.refetch();
    };
    return <LedgerFailure error={overview.error} onRetry={handleRetry} renderError={renderError} />;
  }
  return <TrialBalanceView loading={loading} overview={overview.data} renderError={renderError} />;
};
