import { EProjectStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  ProjectCloseDialog,
  ProjectDeleteBlockedDialog,
  ProjectDeleteDialog,
} from './project-confirm-dialogs';
import { ProjectFormDialog } from './project-form-dialog';

import type { IProject } from '@finny/shared';

import type { TProjectDialog, TProjectDone } from '../use-project-actions';

interface IProjectDialogsProps {
  dialog: TProjectDialog;
  onClose: () => void;
  onDone: TProjectDone;
  onOpen: (dialog: NonNullable<TProjectDialog>) => void;
  /** QT-93 b: the row selected once the project left the list. */
  getRowAfterDelete: (project: IProject) => string | null;
  /** Given on the page of a project: an edit saved there stays on that page (QT-93 a). */
  onEdited?: (notice: string) => void;
}

/** The dialog open over the list or the page of a project, if any. */
export const ProjectDialogs = ({
  dialog,
  onClose,
  onDone,
  onOpen,
  getRowAfterDelete,
  onEdited,
}: IProjectDialogsProps) => {
  const { t } = useTranslation('project');
  if (dialog === null) return null;
  if (dialog.kind === 'add' || dialog.kind === 'edit') {
    const project = dialog.kind === 'edit' ? dialog.project : null;
    return (
      <ProjectFormDialog
        onClose={onClose}
        project={project}
        onSaved={(saved) => {
          if (project && onEdited) onEdited(t('notice.saved', { code: saved.code }));
          else onDone(t(project ? 'notice.saved' : 'notice.added', { code: saved.code }), saved.id);
        }}
      />
    );
  }
  const { project } = dialog;
  if (dialog.kind === 'close') {
    return (
      <ProjectCloseDialog
        onClose={onClose}
        project={project}
        onDone={() =>
          onDone(t('notice.closed', { code: project.code }), project.id, EProjectStatus.Closed)
        }
      />
    );
  }
  if (dialog.kind === 'deleteBlocked') {
    return <ProjectDeleteBlockedDialog onClose={onClose} project={project} />;
  }
  return (
    <ProjectDeleteDialog
      onBlocked={() => onOpen({ kind: 'deleteBlocked', project })}
      onClose={onClose}
      onDone={() => onDone(t('notice.deleted', { code: project.code }), getRowAfterDelete(project))}
      project={project}
    />
  );
};
