import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { ProjectScreen } from '@/features/project';

import styles from './admin-page.module.css';
import { useCatalogRefusalTitle } from './use-catalog-refusal-title';

/** Placeholder rows while the projects load. */
const LOADING_ROWS = 5;

/** "Danh mục › Dự án" (FIN-02 UC 4.15), for View of FIN-02 at the working company. */
export const ProjectsPage = () => {
  const { t } = useTranslation('project');
  const refusalTitle = useCatalogRefusalTitle();

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        module={EAuditModule.Fin02}
        refusalTitle={refusalTitle}
      >
        <ProjectScreen
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
