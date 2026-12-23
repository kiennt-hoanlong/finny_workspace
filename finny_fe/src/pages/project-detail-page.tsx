import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router';

import { ErrorState, ListSkeleton, NotFoundState, PageTitle } from '@/components/common';
import { PermissionGate } from '@/features/access';
import { ProjectDetailScreen } from '@/features/project';

import { AccountingRefusal } from './accounting-refusal';
import styles from './admin-page.module.css';

/** Placeholder rows while the project loads. */
const LOADING_ROWS = 4;

/** The page of one project with its sub items (FIN-02 UC 4.15, Figma 1481:76484). */
export const ProjectDetailPage = () => {
  const { t } = useTranslation('project');
  const { id = '' } = useParams();

  return (
    <section className={styles.page}>
      <PageTitle title={t('page.title')} />
      <PermissionGate
        action={EPermissionAction.View}
        fallback={<AccountingRefusal />}
        module={EAuditModule.Fin02}
      >
        <ProjectDetailScreen
          key={id}
          id={id}
          loading={<ListSkeleton rows={LOADING_ROWS} />}
          notFound={<NotFoundState />}
          renderError={({ onRetry, requestId }) => (
            <ErrorState onRetry={onRetry} requestId={requestId} />
          )}
        />
      </PermissionGate>
    </section>
  );
};
