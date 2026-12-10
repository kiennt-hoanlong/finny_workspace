import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ForbiddenState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import {
  PartnerBreadcrumb,
  PartnerMergeSuggestionList,
  PartnerMergeSuggestionStatusFilter,
} from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/** Placeholder rows while the first page of suggestions loads, as on the partner list. */
const LOADING_ROWS = 5;

/**
 * FIN-03 design 4.9 Bước 1: the merge suggestions, oldest first (Figma 738:10481). For whoever
 * holds FIN-03 View, the cell of `GET /partner-merge-suggestions`; the tab is named either way.
 */
export const PartnerMergeSuggestionsPage = () => {
  const { t } = useTranslation('partner');

  return (
    <>
      <PageTitle title={t('merge.listTitle')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<ForbiddenState />}
        module={EAuditModule.Fin03}
      >
        <section className={styles.page}>
          <PartnerBreadcrumb current={t('merge.listTitle')} />
          <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('merge.listTitle')}</h1>
          <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{t('merge.oldestFirst')}</p>
          <PartnerMergeSuggestionStatusFilter />
          <PartnerMergeSuggestionList
            loading={<ListSkeleton rows={LOADING_ROWS} />}
            renderError={({ onRetry, requestId }) => (
              <ErrorState onRetry={onRetry} requestId={requestId} />
            )}
          />
        </section>
      </PermissionGate>
    </>
  );
};
