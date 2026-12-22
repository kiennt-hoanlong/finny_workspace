import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { isApiError } from '@/lib';
import { Badge, Button, Callout, Card, cn, useToast } from '@mindra-ui';

import { PROJECT_PARAMS } from '../config';
import { useProjectListQuery, useProjectPageParams } from '../hooks';
import {
  filterProjects,
  getCustomerChoices,
  getProjectPage,
  getRowAfterRemoval,
  resolveProjectPage,
  sortProjects,
} from '../project-view';
import { useProjectActions } from '../use-project-actions';
import { useProjectErrorText } from '../use-project-error-text';
import { ProjectBreadcrumb } from './project-breadcrumb';
import { ProjectDialogs } from './project-dialogs';
import { ProjectFilters } from './project-filters';
import { ProjectPagination } from './project-pagination';
import { ProjectTable } from './project-table';
import styles from './project.module.css';

import type { IProject } from '@finny/shared';
import type { ReactNode } from 'react';

interface IProjectScreenProps {
  loading: ReactNode;
  renderError: (props: { onRetry: () => void; requestId: string | undefined }) => ReactNode;
}

/** The title row, the filters, the list and its dialogs, once the projects are here. */
const ProjectListView = ({ projects }: { projects: IProject[] }) => {
  const { t } = useTranslation('project');
  const { showToast } = useToast();
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { params, setParams, filter, setFilter, selectedId, select } = useProjectPageParams();
  const actions = useProjectActions((notice, id, changedTo) => {
    showToast(notice);
    select(id, changedTo);
  });
  const rows = sortProjects(
    filterProjects(projects, filter),
    params[PROJECT_PARAMS.sort],
    params[PROJECT_PARAMS.direction],
  );
  const page = resolveProjectPage(params[PROJECT_PARAMS.page], rows, selectedId);
  const emptyText = projects.length === 0 ? t('empty.none', { company }) : t('empty.noMatch');

  return (
    <div className={styles.screen}>
      <ProjectBreadcrumb />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('page.title')}</h1>
        {company ? <Badge variant="outline">{company}</Badge> : null}
      </header>
      <ProjectFilters customers={getCustomerChoices(projects)} filter={filter} onChange={setFilter}>
        {actions.permissions.canCreate ? (
          <Button onClick={actions.openAdd}>{t('action.add')}</Button>
        ) : null}
      </ProjectFilters>
      <Card className={styles.tableCard}>
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')}>
            {t('page.cardTitle', { company })}
          </h2>
        </div>
        {rows.length > 0 ? (
          <div className={styles.tableScroll}>
            <ProjectTable
              isPending={actions.isPending}
              onAction={actions.run}
              permissions={actions.permissions}
              rows={getProjectPage(rows, page)}
              selectedId={selectedId}
            />
          </div>
        ) : (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{emptyText}</p>
        )}
        <ProjectPagination
          page={page}
          total={rows.length}
          onPageChange={(next) => {
            void setParams({ [PROJECT_PARAMS.page]: next });
          }}
        />
      </Card>
      <ProjectDialogs
        dialog={actions.dialog}
        getRowAfterDelete={(project) => getRowAfterRemoval(rows, project.id)}
        onClose={actions.close}
        onDone={actions.finish}
        onOpen={actions.open}
      />
    </div>
  );
};

/** "Danh mục › Dự án" (FIN-02 UC 4.15). */
export const ProjectScreen = ({ loading, renderError }: IProjectScreenProps) => {
  const query = useProjectListQuery();
  const errorText = useProjectErrorText();

  if (query.isPending) return loading;
  if (query.isError) {
    if (isApiError(query.error, 403)) {
      return <Callout title={errorText(query.error)} tone="destructive" />;
    }
    const requestId = isApiError(query.error) ? query.error.requestId : undefined;
    const handleRetry = (): void => {
      void query.refetch();
    };
    return renderError({ onRetry: handleRetry, requestId });
  }
  return <ProjectListView projects={query.data} />;
};
