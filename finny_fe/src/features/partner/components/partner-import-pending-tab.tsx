import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import { Callout, Card, cn } from '@mindra-ui';

import { useFocusAfterRowLeft } from '../use-focus-after-row-left';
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
 * already in the directory, each with its suggestions and its three buttons. A row decided leaves
 * the list with the focus its card had: the cards take it, or the frame above them that tells why
 * no partner was added, or that someone else decided first.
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
  const cardsRef = useFocusAfterRowLeft(view.decidedRowId, page?.items);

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
      {view.notAddedText ? <PartnerImportOutcome title={view.notAddedText} tone="warning" /> : null}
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
        <div
          ref={cardsRef}
          aria-label={t('import.tabs.pending')}
          className={cn(styles.cards, isStale && styles.stale)}
          inert={isStale}
          role="group"
          tabIndex={-1}
        >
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
