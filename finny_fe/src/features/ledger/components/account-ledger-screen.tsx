import { ELedgerPartyKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useAccountingOverviewQuery } from '@/features/journal';
import {
  BookEmptyState,
  BookPageHeader,
  BookTabs,
  LedgerIncidentBanner,
} from '@/features/journal-book';
import { Button, Card } from '@mindra-ui';

import { useAccountLedgerExport } from '../hooks';
import { toAccountLedgerPath } from '../ledger-trace';
import { toAccountLedgerExport } from '../search-params';
import { useAccountLedger } from '../use-account-ledger';
import { useExportErrorToast } from '../use-export-error-toast';
import { AccountLedgerCard } from './account-ledger-card';
import { AccountLedgerFilters } from './account-ledger-filters';
import balanceStyles from './balances.module.css';
import { LedgerBackButton } from './ledger-back-button';
import { LedgerFailure } from './ledger-failure';

import type { IAccountingOverview } from '@finny/shared';

import type { TAccountLedgerKind } from '../ledger-trace';
import type { ILedgerScreenSlots } from './ledger-failure';

/** The form of Thông tư 99 both ledgers follow, as the design marks them. */
const LEDGER_FORM = 'S03b-DN';

/** The body of the card while there is no ledger to ask for. */
const LedgerPrompt = ({ title, description }: { title: string; description: string }) => (
  <Card className={balanceStyles.card}>
    <BookEmptyState description={description} icon="document" title={title} />
  </Card>
);

interface IAccountLedgerViewProps extends ILedgerScreenSlots {
  kind: TAccountLedgerKind;
  overview: IAccountingOverview;
}

/** The page once the periods of the company are known. */
const AccountLedgerView = ({ kind, overview, loading, renderError }: IAccountLedgerViewProps) => {
  const { t } = useTranslation('ledger');
  const { params, setParams, partner, cashSource, days, request, ledger } = useAccountLedger(
    kind,
    overview,
  );
  const exporter = useAccountLedgerExport();
  useExportErrorToast(exporter);
  const partnerCode = kind === 'sub' ? params.partnerCode : 'current';
  const party = ledger.data?.party?.kind === ELedgerPartyKind.Partner ? ledger.data.party : null;
  // The ledger of a merged partner is that of the partner kept, unless "Theo mã gốc" or days that
  // were all locked at the merge (QT-37): the field names the partner the ledger is of, whatever
  // the address says.
  const shownPartnerId = ledger.isPlaceholderData ? partner : (party?.id ?? partner);
  // The rows of the filter before stay while the next load: they may be of another source.
  const fundSource = ledger.data?.fundSource ?? null;
  const shownSource = fundSource?.id === cashSource ? fundSource : null;

  return (
    <div className={balanceStyles.screen}>
      <BookPageHeader
        formCode={LEDGER_FORM}
        title={kind === 'sub' ? t('subLedger.title') : t('generalLedger.title')}
        actions={
          <>
            <Button
              disabled={request === null || exporter.isExporting}
              onClick={() => request && exporter.start(toAccountLedgerExport(request, partnerCode))}
              variant="outline"
            >
              {t('action.export')}
            </Button>
            <LedgerBackButton />
          </>
        }
      />
      <LedgerIncidentBanner />
      <BookTabs />
      {days ? (
        <AccountLedgerFilters
          accountId={params.account}
          cashSource={shownSource}
          cashSourceId={cashSource}
          days={days}
          isLoading={ledger.isFetching}
          kind={kind}
          partner={party}
          partnerCode={params.partnerCode}
          partnerId={partner ? shownPartnerId : null}
          partnerScope={params.partnerScope}
          q={params.q}
          version={params.version}
          onChange={(patch) => {
            void setParams(patch);
          }}
        />
      ) : null}
      {!days ? (
        <LedgerPrompt
          description={t('balances.noPeriodHint')}
          title={t('balances.noPeriodTitle')}
        />
      ) : null}
      {days && !request ? (
        <LedgerPrompt description={t('ledger.chooseHint')} title={t('ledger.chooseTitle')} />
      ) : null}
      {days && request ? (
        <AccountLedgerCard
          highlightedLineId={kind === 'sub' ? params.line : null}
          ledger={ledger}
          loading={loading}
          partnerCode={partnerCode}
          renderError={renderError}
          context={{
            kind,
            path: toAccountLedgerPath(kind, params),
            version: params.version,
            accountId: request.accountId,
            partnerId: partner,
            partnerScope: params.partnerScope,
            cashSourceId: cashSource,
            days,
          }}
        />
      ) : null}
    </div>
  );
};

interface IAccountLedgerScreenProps extends ILedgerScreenSlots {
  kind: TAccountLedgerKind;
}

/**
 * "Sổ cái" and "Sổ chi tiết" (FIN-13 UC 4.7 bước 3 to 6, UC 4.9 bước 2 and 3), two tabs of "Sổ
 * sách". Without days in the address they open on the current period; without an account they
 * ask for one.
 */
export const AccountLedgerScreen = ({ kind, loading, renderError }: IAccountLedgerScreenProps) => {
  const overview = useAccountingOverviewQuery();

  if (overview.isPending) return loading;
  if (overview.isError) {
    const handleRetry = (): void => {
      void overview.refetch();
    };
    return <LedgerFailure error={overview.error} onRetry={handleRetry} renderError={renderError} />;
  }
  return (
    <AccountLedgerView
      kind={kind}
      loading={loading}
      overview={overview.data}
      renderError={renderError}
    />
  );
};
