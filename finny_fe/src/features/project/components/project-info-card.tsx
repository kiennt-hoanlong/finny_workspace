import { useTranslation } from 'react-i18next';

import { Card, cn, DataGrid, GridBody, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { PROJECT_SORT_KEYS } from '../config';
import { ProjectCells } from './project-cells';
import { ProjectRowActions } from './project-row-actions';
import styles from './project.module.css';

import type { IProject } from '@finny/shared';

import type { IProjectPermissions, TProjectAction } from '../project-view';

interface IProjectInfoCardProps {
  project: IProject;
  permissions: IProjectPermissions;
  isPending: boolean;
  onAction: (action: TProjectAction, project: IProject) => void;
}

/** "Thông tin dự án" (Figma 1481:76484): the row of the list, with its buttons. */
export const ProjectInfoCard = ({
  project,
  permissions,
  isPending,
  onAction,
}: IProjectInfoCardProps) => {
  const { t } = useTranslation('project');
  return (
    <Card aria-labelledby="project-info-title" className={styles.tableCard} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id="project-info-title">
          {t('page.info')}
        </h2>
      </div>
      <div className={styles.tableScroll}>
        <DataGrid>
          <GridHead>
            <GridRow>
              {PROJECT_SORT_KEYS.map((column) => (
                <GridHeaderCell key={column}>{t(`column.${column}`)}</GridHeaderCell>
              ))}
              <GridHeaderCell aria-label={t('column.actions')} />
            </GridRow>
          </GridHead>
          <GridBody>
            <GridRow>
              <ProjectCells code={project.code} project={project} />
              <ProjectRowActions
                isPending={isPending}
                onAction={onAction}
                permissions={permissions}
                project={project}
              />
            </GridRow>
          </GridBody>
        </DataGrid>
      </div>
    </Card>
  );
};
