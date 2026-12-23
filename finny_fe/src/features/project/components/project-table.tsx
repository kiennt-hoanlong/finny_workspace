import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { DataGrid, GridBody, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { composeProjectPath, PROJECT_SORT_KEYS } from '../config';
import { ProjectCells } from './project-cells';
import { ProjectRowActions } from './project-row-actions';
import { ProjectSortHeader } from './project-sort-header';
import styles from './project.module.css';

import type { IProject } from '@finny/shared';

import type { IProjectPermissions, TProjectAction } from '../project-view';

/** QT-93 a: the row selected after a write is brought into view. */
const scrollIntoView = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView({ block: 'nearest' });
};

interface IProjectTableProps {
  rows: IProject[];
  selectedId: string | null;
  permissions: IProjectPermissions;
  isPending: boolean;
  onAction: (action: TProjectAction, project: IProject) => void;
}

/** The projects of one page (Figma 681:59966): a press on a code opens its page. */
export const ProjectTable = ({
  rows,
  selectedId,
  permissions,
  isPending,
  onAction,
}: IProjectTableProps) => {
  const { t } = useTranslation('project');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          {PROJECT_SORT_KEYS.map((column) => (
            <ProjectSortHeader key={column} column={column} />
          ))}
          <GridHeaderCell aria-label={t('column.actions')} />
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((project) => (
          <GridRow
            key={project.id}
            ref={project.id === selectedId ? scrollIntoView : undefined}
            isSelected={project.id === selectedId}
          >
            <ProjectCells
              project={project}
              code={
                <Link className={styles.codeLink} to={composeProjectPath(project.id)}>
                  {project.code}
                </Link>
              }
            />
            <ProjectRowActions
              isPending={isPending}
              onAction={onAction}
              permissions={permissions}
              project={project}
            />
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
