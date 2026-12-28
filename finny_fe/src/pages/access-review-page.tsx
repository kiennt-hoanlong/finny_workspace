import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import {
  AccessReviewList,
  AccessReviewToolbar,
  PrintAccessReviewButton,
  ReviewBreadcrumb,
} from '@/features/access-review';
import { cn } from '@mindra-ui';

import styles from './access-review-pages.module.css';

/** Placeholder rows while the first page of the review loads. */
const LOADING_ROWS = 5;

const AccessReviewContent = () => {
  const { t } = useTranslation('accessReview');

  return (
    <section className={styles.page}>
      <PageTitle title={t('review.title')} />
      <ReviewBreadcrumb current={t('review.title')} />
      <AdminTabs />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('review.title')}</h1>
        <PrintAccessReviewButton />
      </header>
      <p className={cn(styles.description, 'mindra-text-sm-regular')}>{t('review.description')}</p>
      <AccessReviewToolbar />
      <AccessReviewList
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId, error }) => (
          <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};

/**
 * "Rà soát quyền" (FIN-01 UC 4.12, main flow; Figma 736:300616). Open to a user with View on
 * FIN-01 at the working company; the backend keeps the rows to the companies they may review.
 */
export const AccessReviewPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin01}>
    <AccessReviewContent />
  </PermissionGate>
);
