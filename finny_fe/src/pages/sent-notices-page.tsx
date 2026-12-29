import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { NoticeBoard, NoticeBreadcrumb, NoticeToolbar, NoticeWarning } from '@/features/notice';
import { cn } from '@mindra-ui';

import styles from './user-page.module.css';

/** Placeholder rows while the first page of notices, or the details of a row, load. */
const LOADING_ROWS = 5;

const SentNoticesContent = () => {
  const { t } = useTranslation('notice');

  return (
    <section className={styles.page}>
      <PageTitle title={t('title')} />
      <NoticeWarning />
      <NoticeBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('title')}</h1>
      </header>
      <NoticeToolbar />
      <NoticeBoard
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId, error }) => (
          <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};

/**
 * "Quản trị › Kết nối › Thông báo đã gửi" (FIN-04 UC-02; Figma 1657:11592): what Finny sent, to
 * whom, and whether it arrived; a failed notice is sent again by who holds Update. Without View of
 * FIN-04 the page shows no data (E3). The server then decides which notices the viewer sees: those
 * of every company where they hold View, whatever company they work in.
 */
export const SentNoticesPage = () => (
  <PermissionGate action={EPermissionAction.View} module={EAuditModule.Fin04}>
    <SentNoticesContent />
  </PermissionGate>
);
