import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate, GridCell } from '@mindra-ui';

import { ProjectStatusBadge } from './project-status-badge';
import styles from './project.module.css';

import type { IProject } from '@finny/shared';
import type { ReactNode } from 'react';

/**
 * The cells of a project after its code (UC 4.15 bước 1): name, customer ("Nội bộ" without one,
 * Figma 681:59966), manager, dates as dd/mm/yyyy, status.
 */
export const ProjectCells = ({ project, code }: { project: IProject; code: ReactNode }) => {
  const { t } = useTranslation('project');
  return (
    <>
      <GridCell>{code}</GridCell>
      <GridCell className={styles.nameCell}>
        <span className={styles.nameText} title={project.name}>
          {project.name}
        </span>
      </GridCell>
      <GridCell>{project.customer?.name ?? t('label.internal')}</GridCell>
      <GridCell>{project.manager?.fullName}</GridCell>
      <GridCell>{project.startDate ? formatIsoAsVnDate(project.startDate) : null}</GridCell>
      <GridCell>{project.endDate ? formatIsoAsVnDate(project.endDate) : null}</GridCell>
      <GridCell type="status">
        <ProjectStatusBadge status={project.status} />
      </GridCell>
    </>
  );
};
