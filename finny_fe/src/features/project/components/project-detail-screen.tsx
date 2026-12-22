import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Badge, Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { PROJECT_PARAMS, PROJECTS_PATH } from '../config';
import { useProjectQuery } from '../hooks';
import { canAddSubItem } from '../project-view';
import { useProjectActions } from '../use-project-actions';
import { useProjectErrorText } from '../use-project-error-text';
import { useSubItemActions } from '../use-sub-item-actions';
import { ProjectBreadcrumb } from './project-breadcrumb';
import { ProjectDialogs } from './project-dialogs';
import { ProjectInfoCard } from './project-info-card';
import styles from './project.module.css';
import { SubItemDialogs } from './sub-item-dialogs';
import { SubItemTable } from './sub-item-table';

import type { IProjectDetail } from '@finny/shared';
import type { ReactNode } from 'react';

interface IProjectDetailScreenProps {
  id: string;
  loading: ReactNode;
  notFound: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** The page of one project (Figma 1481:76484): its row, its sub items and their dialogs. */
const ProjectDetailView = ({ project }: { project: IProjectDetail }) => {
  const { t } = useTranslation('project');
  const { showToast } = useToast();
  const navigate = useNavigate();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  // QT-93 a: a write on the project leads back to the list with its row selected.
  const actions = useProjectActions((notice, selectedId, changedTo) => {
    showToast(notice);
    const query = new URLSearchParams({
      ...(selectedId ? { [PROJECT_PARAMS.selected]: selectedId } : {}),
      ...(changedTo ? { [PROJECT_PARAMS.status]: changedTo } : {}),
    }).toString();
    void navigate(query ? `${PROJECTS_PATH}?${query}` : PROJECTS_PATH);
  });
  const canAdd = canAddSubItem(project, actions.permissions.canCreate);
  const subItems = useSubItemActions(project.id);

  return (
    <div className={styles.screen}>
      <ProjectBreadcrumb projectCode={project.code} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {t('format.title', { code: project.code, name: project.name })}
        </h1>
        {company ? <Badge variant="outline">{company}</Badge> : null}
      </header>
      <ProjectInfoCard
        isPending={actions.isPending}
        onAction={actions.run}
        permissions={actions.permissions}
        project={project}
      />
      <Card aria-labelledby="project-sub-items-title" className={styles.tableCard} role="region">
        <div className={styles.cardHeader}>
          <h2
            className={cn(styles.cardTitle, 'mindra-text-base-semibold')}
            id="project-sub-items-title"
          >
            {t('page.subItems')}
          </h2>
          {canAdd ? (
            <div className={styles.actions}>
              <Button onClick={subItems.openAdd}>{t('action.addSubItem')}</Button>
            </div>
          ) : null}
        </div>
        {project.subItems.length > 0 ? (
          <div className={styles.tableScroll}>
            <SubItemTable
              isPending={subItems.isPending}
              onAction={subItems.run}
              permissions={actions.permissions}
              project={project}
              selectedId={subItems.selectedId}
              subItems={project.subItems}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
            {t(canAdd ? 'empty.noSubItemAdd' : 'empty.noSubItem', { code: project.code })}
          </p>
        )}
      </Card>
      <ProjectDialogs
        dialog={actions.dialog}
        getRowAfterDelete={() => null}
        onClose={actions.close}
        onDone={actions.finish}
        onOpen={actions.open}
        onEdited={(notice) => {
          actions.close();
          showToast(notice);
        }}
      />
      <SubItemDialogs
        dialog={subItems.dialog}
        onClose={subItems.close}
        onDone={subItems.finish}
        project={project}
      />
    </div>
  );
};

/** "Danh mục › Dự án › {mã}" (FIN-02 UC 4.15, luồng khai hạng mục con). */
export const ProjectDetailScreen = ({
  id,
  loading,
  notFound,
  renderError,
}: IProjectDetailScreenProps) => {
  const query = useProjectQuery(id);
  const errorText = useProjectErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 404)) return notFound;
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error)} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <ProjectDetailView project={query.data} />;
};
