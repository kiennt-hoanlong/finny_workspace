import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import { Callout, Card, cn } from '@mindra-ui';

import { usePartnerImportPending } from '../use-partner-import-pending';
import { PartnerImportOutcome } from './partner-import-outcome';
import { PartnerImportPendingCard } from './partner-import-pending-card';
import { PartnerImportPendingFilters } from './partner-import-pending-filters';
import { PartnerImportQueryState } from './partner-import-query-state';
import styles from './partner-import-tab.module.css';
import { PartnerPager } from './partner-pager';

import type { IPartnerListSlots } from '../types';

/**
 * The "Dòng chờ chọn" tab of design 4.6 (UC 4.6 step 6): the rows that look like a partner
 * already in the directory, each with its suggestions and its three buttons. The outcome of the
 * last choice stays above the cards, as the row it was for leaves the list, and takes the focus
 * the row's card had.
 */
export const PartnerImportPendingTab = ({ loading, renderError }: IPartnerListSlots) => {
  const { t } = useTranslation('partner');
  const view = usePartnerImportPending();
  const page = view.isPastLast ? undefined : view.rows.data;
  // The rows of the page left, kept while the page asked for is read, fade and take no choice: a
  // dialog opened on one would go with its card.
  const isStale = view.rows.isPlaceholderData;
  // For the buttons of a row as well as for the dialog of "Bỏ qua dòng này" on top of it.
  useFocusAfterSend(view.isResolving);

  return (
    <div className={styles.tab}>
      <PartnerImportPendingFilters
        onRunChange={view.setRun}
        onSourceChange={view.setSource}
        runId={view.runId}
        runs={view.runOptions}
        source={view.source}
      />
      <Callout title={t('import.pending.rememberTitle')} tone="info">
        {t('import.pending.rememberNote')}
      </Callout>
      {view.decision ? (
        <PartnerImportOutcome
          key={view.decision.rowId}
          title={view.decision.text}
          tone={view.decision.tone}
        />
      ) : null}
      {view.lostErrorText ? (
        <PartnerImportOutcome title={view.lostErrorText} tone="destructive" />
      ) : null}
      <PartnerImportQueryState
        isPastLast={view.isPastLast}
        loading={loading}
        query={view.rows}
        renderError={renderError}
      />
      {page ? (
        <div className={cn(styles.cards, isStale && styles.stale)} inert={isStale}>
          {page.items.length === 0 ? (
            <Card className={styles.empty}>
              <p className={cn(styles.emptyTitle, 'mindra-text-sm-medium')}>
                {t('import.pending.empty')}
              </p>
              <p className={cn(styles.emptyHint, 'mindra-text-xs-regular')}>
                {t('import.pending.emptyHint')}
              </p>
            </Card>
          ) : null}
          {page.items.map((row) => (
            <PartnerImportPendingCard
              key={row.id}
              errorText={row.id === view.errorRowId ? view.errorText : undefined}
              isResolving={view.isResolving}
              resolve={view.resolve}
              row={row}
            />
          ))}
        </div>
      ) : null}
      {page ? <PartnerPager meta={page.meta} onPageChange={view.setPage} /> : null}
    </div>
  );
};
