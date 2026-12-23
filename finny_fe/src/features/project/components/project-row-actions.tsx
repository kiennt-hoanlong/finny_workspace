import { useTranslation } from 'react-i18next';

import { getProjectActions } from '../project-view';
import { RowActionsCell } from './row-actions-cell';

import type { IProject } from '@finny/shared';

import type { IProjectPermissions, TProjectAction } from '../project-view';

interface IProjectRowActionsProps {
  project: IProject;
  permissions: IProjectPermissions;
  /** "Dùng lại" is running: its button is dimmed (QT-93 e). */
  isPending: boolean;
  onAction: (action: TProjectAction, project: IProject) => void;
}

const LABEL_KEYS: Record<TProjectAction, string> = {
  edit: 'action.edit',
  close: 'action.close',
  reactivate: 'action.reactivate',
  delete: 'action.delete',
};

/** "Sửa · Đóng dự án · Xóa" or "Sửa · Dùng lại" by status and permission (Figma 1481:48884). */
export const ProjectRowActions = ({
  project,
  permissions,
  isPending,
  onAction,
}: IProjectRowActionsProps) => {
  const { t } = useTranslation('project');
  const actions = getProjectActions(project, permissions).map((action) => ({
    id: action,
    label: t(LABEL_KEYS[action]),
    isDestructive: action === 'delete',
    isDisabled: action === 'reactivate' && isPending,
    onSelect: () => onAction(action, project),
  }));
  return <RowActionsCell actions={actions} code={project.code} />;
};
