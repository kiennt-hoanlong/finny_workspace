import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import {
  PartnerBreadcrumb,
  PartnerMergeSuggestionList,
  PartnerMergeSuggestionOrderNote,
  PartnerMergeSuggestionToolbar,
} from '@/features/partner';
import { cn } from '@mindra-ui';

import styles from './partner-page.module.css';

/** Placeholder rows while the first page of suggestions loads, as on the partner list. */
const LOADING_ROWS = 5;

/**
 * FIN-03 design 4.9 Bước 1: the merge suggestions, those waiting oldest first (Figma 738:10481).
 * FIN-03 View, the cell of `GET /partner-merge-suggestions`, is checked by the layout of the
 * directory.
 */
export const PartnerMergeSuggestionsPage = () => {
  const { t } = useTranslation('partner');

  return (
    <>
      <PageTitle title={t('merge.listTitle')} />
      <section className={styles.page}>
        <PartnerBreadcrumb current={t('merge.listTitle')} />
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('merge.listTitle')}</h1>
        <PartnerMergeSuggestionOrderNote
          className={cn(styles.subtitle, 'mindra-text-sm-regular')}
        />
        <PartnerMergeSuggestionToolbar />
        <PartnerMergeSuggestionList
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </section>
    </>
  );
};
