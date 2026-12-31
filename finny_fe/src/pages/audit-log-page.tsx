import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { AdminTabs, PermissionGate } from '@/features/access';
import { ReviewBreadcrumb } from '@/features/access-review';
import { AuditExportButton } from '@/features/audit-export';
import { AuditLogScreen, useAuditExportFilter, useAuditLogRefusal } from '@/features/audit-log';
import { cn } from '@mindra-ui';

import styles from './access-review-pages.module.css';

import type { IAuditLogErrorProps } from '@/features/audit-log';

/** Placeholder rows while the list or a line loads for the first time. */
const LOADING_ROWS = 5;

const AuditLogContent = () => {
  const { t } = useTranslation('auditLog');
  const exportFilter = useAuditExportFilter();
  const renderError = ({ onRetry, requestId, error }: IAuditLogErrorProps) => (
    <ErrorState error={error} onRetry={onRetry} requestId={requestId} />
  );

  return (
    <section className={styles.page}>
      <PageTitle title={t('title')} />
      <ReviewBreadcrumb current={t('breadcrumb')} />
      <AdminTabs />
      <div className={styles.heading}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('title')}</h1>
        {/* UC-04: shown to who holds the Export cell of FIN-21 (Figma 1665:70492). */}
        <AuditExportButton filter={exportFilter} />
      </div>
      <AuditLogScreen loading={<ListSkeleton rows={LOADING_ROWS} />} renderError={renderError} />
    </section>
  );
};

/**
 * "Nhật ký truy cập" (FIN-21 UC-02; Figma 1667:211141). Open to a user with View on FIN-21 at
 * the working company, active or not. Anyone else is led home and told why (E1): until the BA
 * answers issue #134, as every other page does (FIN-01 mục 6 dòng 11).
 */
export const AuditLogPage = () => {
  const refusal = useAuditLogRefusal();

  return (
    <PermissionGate
      action={EPermissionAction.View}
      module={EAuditModule.Fin21}
      refusalLink={refusal.link}
      refusalTitle={refusal.title}
    >
      <AuditLogContent />
    </PermissionGate>
  );
};
