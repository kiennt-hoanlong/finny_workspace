import { useCallback } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { ACCOUNTING_PATH } from '@/features/journal';
import { isApiError } from '@/lib';
import { cn, Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { useOpenDiscrepanciesQuery } from '../hooks';
import { RECONCILIATION_TABS } from '../search-params';
import { useRecalculation } from '../use-recalculation';
import { useReconciliationParams } from '../use-reconciliation-params';
import { OpenTab } from './open-tab';
import { RecalculateDialog } from './recalculate-dialog';
import styles from './reconciliation.module.css';
import { RunsTab } from './runs-tab';

import type { ReactNode } from 'react';

import type { TReconciliationTab } from '../search-params';
import type { IScreenStates } from './screen-states';

const FORBIDDEN = 403;

const isTab = (value: string): value is TReconciliationTab =>
  RECONCILIATION_TABS.some((tab) => tab === value);

interface IReconciliationViewProps extends IScreenStates {
  /** Shown in the screen's place when the backend refuses the figures. */
  forbidden: ReactNode;
}

/**
 * "Đối soát số dư" (FIN-13 UC 4.13; Figma 385:1426): the runs and the lines still open, in two
 * tabs. The number on the second tab counts rows of that tab: one per period, account and party.
 * Nothing here edits a figure or deletes a run or a line (QT-58).
 */
export const ReconciliationView = ({
  loading,
  renderError,
  forbidden,
}: IReconciliationViewProps) => {
  const { t } = useTranslation('reconciliation');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const [{ tab, openPage }, setParams] = useReconciliationParams();
  const openQuery = useOpenDiscrepanciesQuery({ page: openPage });
  const showRun = useCallback(
    (runId: string): void => {
      void setParams({ tab: 'runs', run: runId, line: null, linePage: null });
    },
    [setParams],
  );
  const recalculation = useRecalculation({ onDone: showRun });

  if (isApiError(openQuery.error, FORBIDDEN)) return forbidden;

  const handleTabChange = (value: string): void => {
    if (!isTab(value)) return;
    recalculation.dismiss();
    void setParams({ tab: value, line: null });
  };
  const openTotal = openQuery.data?.meta.total;
  const panels: Record<TReconciliationTab, ReactNode> = {
    runs: <RunsTab loading={loading} recalculation={recalculation} renderError={renderError} />,
    open: <OpenTab loading={loading} recalculation={recalculation} renderError={renderError} />,
  };

  return (
    <div className={styles.screen}>
      <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
        <Link className={cn(styles.crumb, styles.back)} to={ACCOUNTING_PATH}>
          {t('accounting')}
        </Link>
        <span aria-current="page" className={styles.crumb}>
          {t('title')}
        </span>
      </nav>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('title')}</h1>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('company', { company })}</p>
      <Tabs
        className={styles.screen}
        defaultValue="runs"
        onValueChange={handleTabChange}
        value={tab}
      >
        <TabsList aria-label={t('tabs.label')} variant="line">
          <TabsTrigger value="runs">{t('tabs.runs')}</TabsTrigger>
          <TabsTrigger value="open">
            {openTotal === undefined ? t('tabs.open') : t('tabs.openCount', { count: openTotal })}
          </TabsTrigger>
        </TabsList>
        <TabsContent className={styles.screen} value={tab}>
          {panels[tab]}
        </TabsContent>
      </Tabs>
      <RecalculateDialog
        company={company}
        isOpen={recalculation.isAsking}
        onCancel={recalculation.cancel}
        onConfirm={recalculation.confirm}
      />
    </div>
  );
};
