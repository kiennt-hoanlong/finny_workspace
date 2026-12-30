import { EApiErrorCode } from '@finny/shared';
import { useQueryStates } from 'nuqs';
import { useTranslation } from 'react-i18next';

import { toVersionAsk, useAccountingOverviewQuery } from '@/features/journal';
import { BookEmptyState } from '@/features/journal-book';
import { hasErrorCode, isApiError } from '@/lib';
import { Button, Card, cn } from '@mindra-ui';

import { usePartyBalancesExport, usePartyBalancesQuery } from '../hooks';
import {
  isPeriodRangeOrdered,
  partyBalancesSearchParams,
  resolvePeriodRange,
} from '../search-params';
import { useExportErrorToast } from '../use-export-error-toast';
import { BalancesFrame } from './balances-frame';
import styles from './balances.module.css';
import { LedgerBackButton } from './ledger-back-button';
import { LedgerFailure } from './ledger-failure';
import { LedgerNotFound } from './ledger-not-found';
import { PartyBalancesCard, PartyBalancesPlaceholder } from './party-balances-card';
import { PartyBalancesFilters } from './party-balances-filters';
import { PartyBalancesPrintButton } from './party-balances-print';

import type { EBooksVersion, IAccountingOverview, IPartyBalanceQuery } from '@finny/shared';

import type { ILedgerScreenSlots } from './ledger-failure';

/** The code of the account a refusal is about, as the server quotes it. */
const getMentionedAccount = (error: unknown): string =>
  isApiError(error) ? (error.mentions[0] ?? '') : '';

interface IPartyBalancesBodyProps extends ILedgerScreenSlots {
  balances: ReturnType<typeof usePartyBalancesQuery>;
  /** No account chosen yet, or one that keeps no balance by party: nothing to load or to show. */
  hasNoTable: boolean;
  version: EBooksVersion;
}

/** Under the filters: the table, or what stands in its place. */
const PartyBalancesBody = ({
  balances,
  hasNoTable,
  version,
  loading,
  renderError,
}: IPartyBalancesBodyProps) => {
  if (hasNoTable) return <PartyBalancesPlaceholder />;
  if (balances.isPending) return loading;
  if (balances.isError) {
    // VALIDATION_FAILED: the id in the address cannot name an account at all. The periods are not in
    // doubt, they come from the company.
    if (hasErrorCode(balances.error, EApiErrorCode.NotFound, EApiErrorCode.ValidationFailed)) {
      return <LedgerNotFound />;
    }
    const handleRetry = (): void => {
      void balances.refetch();
    };
    return <LedgerFailure error={balances.error} onRetry={handleRetry} renderError={renderError} />;
  }
  return (
    <PartyBalancesCard
      balances={balances.data}
      isStale={balances.isPlaceholderData}
      version={version}
    />
  );
};

interface IPartyBalancesViewProps extends ILedgerScreenSlots {
  overview: IAccountingOverview;
}

/** The page once the periods of the company are known. */
const PartyBalancesView = ({ overview, loading, renderError }: IPartyBalancesViewProps) => {
  const { t } = useTranslation('ledger');
  const [params, setParams] = useQueryStates(partyBalancesSearchParams);
  const range = resolvePeriodRange(overview.periods, overview.currentPeriodId, params);
  const isOrdered = range !== null && isPeriodRangeOrdered(range);
  const query: IPartyBalanceQuery | null =
    isOrdered && params.account
      ? {
          accountId: params.account,
          fromPeriodId: range.from.id,
          toPeriodId: range.to.id,
          ...toVersionAsk(params.version),
        }
      : null;
  const balances = usePartyBalancesQuery(query);
  const exporter = usePartyBalancesExport();
  useExportErrorToast(exporter);
  const isUntracked = hasErrorCode(balances.error, EApiErrorCode.AccountNotPartyTracked);
  const shown = query && balances.isSuccess ? balances.data : null;

  return (
    <BalancesFrame
      range={range}
      version={params.version}
      actions={
        <>
          <PartyBalancesPrintButton query={shown ? query : null} />
          <Button
            disabled={shown === null || exporter.isExporting}
            onClick={() => query && exporter.start(query)}
            variant="outline"
          >
            {t('action.export')}
          </Button>
          <LedgerBackButton />
        </>
      }
    >
      {range ? (
        <>
          <PartyBalancesFilters
            accountId={params.account}
            periods={overview.periods}
            range={range}
            version={params.version}
            accountError={
              isUntracked
                ? t('partyBalances.notTracked', { account: getMentionedAccount(balances.error) })
                : undefined
            }
            onChange={(patch) => {
              void setParams(patch);
            }}
          />
          {isOrdered ? (
            <PartyBalancesBody
              balances={balances}
              hasNoTable={query === null || isUntracked}
              loading={loading}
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
      {shown ? (
        <p className={cn(styles.footnote, 'mindra-text-xs-regular')}>
          {t('partyBalances.footnote')}
        </p>
      ) : null}
    </BalancesFrame>
  );
};

/**
 * "Kế toán › Số dư", tab "Số dư theo đối tượng" (UC 4.8 bước 5; Figma 745:26368, 745:26615). The
 * account and the periods come from the address: "Xem theo đối tượng" of the trial balance opens
 * the page on them, and "Quay lại" leads back there (UC 4.9 bước 5). Without an account, or with
 * one that keeps no balance by party (5b), the card shows what to choose instead of a table; with
 * the periods the wrong way round there is no card (1a).
 */
export const PartyBalancesScreen = ({ loading, renderError }: ILedgerScreenSlots) => {
  const overview = useAccountingOverviewQuery();

  if (overview.isPending) return loading;
  if (overview.isError) {
    const handleRetry = (): void => {
      void overview.refetch();
    };
    return <LedgerFailure error={overview.error} onRetry={handleRetry} renderError={renderError} />;
  }
  return <PartyBalancesView loading={loading} overview={overview.data} renderError={renderError} />;
};
