import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { ReportLineScreen } from '@/features/report-line';

import styles from './admin-page.module.css';
import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

/** Placeholder rows while the list loads. */
const LOADING_ROWS = 4;

/** "Danh mục › Chỉ tiêu báo cáo" (FIN-02 UC 4.5), for View of FIN-02 at the working company. */
export const ReportLinesPage = () => {
  const { t } = useTranslation('reportLine');
  const refusalTitle = useCatalogRefusalTitle();

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin02}
        refusalTitle={refusalTitle}
      >
        <ReportLineScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
