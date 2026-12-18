import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useAccountingOverviewQuery } from '@/features/journal';
import { BookEmptyState, BookPageHeader } from '@/features/journal-book';
import { Card } from '@mindra-ui';

import { useCashFlowLinesQuery } from '../hooks';
import { hasLineFilter, resolveCashFlowPeriod, toCashFlowLineQuery } from '../search-params';
import { useCashFlowParams } from '../use-cash-flow-params';
import { CashFlowCallouts } from './cash-flow-callouts';
import { CashFlowFailure } from './cash-flow-failure';
import { CashFlowWorkspace } from './cash-flow-workspace';
import styles from './cash-flow.module.css';

import type { IAccountingOverviewPeriod, TCashFlowPeriod } from '@finny/shared';

import type { ICashFlowScreenSlots } from './cash-flow-failure';

interface ICashFlowPeriodViewProps extends ICashFlowScreenSlots {
  periods: readonly IAccountingOverviewPeriod[];
  period: TCashFlowPeriod;
}

/** The callouts and the lines of one period (chốt 6b D6). */
const CashFlowPeriodView = ({
  periods,
  period,
  loading,
  renderError,
}: ICashFlowPeriodViewProps) => {
  const [params, setParams] = useCashFlowParams();
  const canPost = useWritePermission(EAuditModule.Fin13, EPermissionAction.Post);
  const lines = useCashFlowLinesQuery(toCashFlowLineQuery(period.id, params));
  const [round, setRound] = useState(0);

  const handlePageChange = (page: number): void => {
    void setParams({ page });
  };

  return (
    <>
      {canPost ? (
        <CashFlowCallouts
          period={period}
          unclassified={lines.isPlaceholderData ? undefined : lines.data?.meta.unclassified}
        />
      ) : null}
      <CashFlowWorkspace
        key={round}
        canPost={canPost}
        isFiltered={hasLineFilter(params)}
        lines={lines}
        loading={loading}
        onAssigned={() => setRound((previous) => previous + 1)}
        onPageChange={handlePageChange}
        period={period}
        periods={periods}
        renderError={renderError}
      />
    </>
  );
};

/** The periods of the company, then the one the address names or the earliest open one. */
const CashFlowBody = ({ loading, renderError }: ICashFlowScreenSlots) => {
  const { t } = useTranslation('cashFlow');
  const overview = useAccountingOverviewQuery();
  const [{ period: asked }] = useCashFlowParams();

  if (overview.isPending) return loading;
  if (overview.isError) {
    const handleRetry = (): void => {
      void overview.refetch();
    };
    return (
      <CashFlowFailure error={overview.error} onRetry={handleRetry} renderError={renderError} />
    );
  }
  const period = resolveCashFlowPeriod(overview.data.periods, asked);
  if (!period) {
    return (
      <Card className={styles.card}>
        <BookEmptyState
          description={t('noPeriod.hint')}
          icon="document"
          title={t('noPeriod.title')}
        />
      </Card>
    );
  }
  return (
    <CashFlowPeriodView
      loading={loading}
      period={period}
      periods={overview.data.periods}
      renderError={renderError}
    />
  );
};

/**
 * "Kế toán › Dòng tiền" (FIN-13 UC 4.14; Figma 758:29310): the cash lines of a period and their
 * indicators of B03. Who may post sees what to sort out, changes one line, or ticks several.
 */
export const CashFlowScreen = ({ loading, renderError }: ICashFlowScreenSlots) => {
  const { t } = useTranslation('cashFlow');
  return (
    <div className={styles.screen}>
      <BookPageHeader section={t('title')} title={t('title')} />
      <CashFlowBody loading={loading} renderError={renderError} />
    </div>
  );
};
