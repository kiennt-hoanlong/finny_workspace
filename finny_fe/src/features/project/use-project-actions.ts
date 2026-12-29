import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useOpenDialog } from '@/lib';
import { useToast } from '@mindra-ui';

import { useProjectStatusMutation } from './hooks';
import { useProjectErrorText } from './use-project-error-text';

import type { EProjectStatus, IProject } from '@finny/shared';

import type { IProjectPermissions, TProjectAction } from './project-view';

/** The dialog open over the list or the page of a project. */
export type TProjectDialog =
  | { kind: 'add' }
  | { kind: 'edit' | 'close' | 'delete' | 'deleteBlocked'; project: IProject }
  | null;

const { Fin02 } = EAuditModule;

/**
 * What a done action asks of the page: the sentence to show, the row to select, and the new status
 * of a project closed or used again (QT-93 a to c).
 */
export type TProjectDone = (
  notice: string,
  selectedId: string | null,
  changedTo?: EProjectStatus,
) => void;

/** Each button shows with its cell of FIN-02 at an active company (QT-63, FIN-01 QT-16.2). */
export const useProjectPermissions = (): IProjectPermissions => ({
  canCreate: useWritePermission(Fin02, EPermissionAction.Create),
  canUpdate: useWritePermission(Fin02, EPermissionAction.Update),
  canDelete: useWritePermission(Fin02, EPermissionAction.Delete),
});

/**
 * The actions on a project. "Dùng lại" asks nothing (issue #44) and says a refusal in the corner;
 * the others open their dialog.
 */
export const useProjectActions = (onDone: TProjectDone) => {
  const { t } = useTranslation('project');
  const { showToast } = useToast();
  const errorText = useProjectErrorText();
  const opened = useOpenDialog<NonNullable<TProjectDialog>>();
  const permissions = useProjectPermissions();
  const reopen = useProjectStatusMutation(() => undefined);

  const finish: TProjectDone = (notice, ...done) => {
    if (opened.finish()) onDone(notice, ...done);
    // Another dialog was opened meanwhile: the page under it stays as it is.
    else showToast(notice);
  };

  /** An edit saved on the page of the project: the page stays (QT-93 a). */
  const finishEdit = (notice: string): void => {
    showToast(notice);
    opened.finish();
  };

  const run = (action: TProjectAction, project: IProject): void => {
    if (action === 'reactivate') {
      reopen.mutate(
        { id: project.id, action: 'reopen', expectedUpdatedAt: project.updatedAt },
        {
          onSuccess: (saved) => {
            const notice = t('notice.reactivated', { code: saved.code });
            if (opened.isClear()) onDone(notice, saved.id, saved.status);
            else showToast(notice);
          },
          onError: (error) => showToast(errorText(error), 'destructive'),
        },
      );
      return;
    }
    opened.open({ kind: action, project });
  };

  return {
    dialog: opened.dialog,
    permissions,
    isPending: reopen.isPending,
    openAdd: () => opened.open({ kind: 'add' }),
    open: opened.open,
    close: opened.close,
    finish,
    finishEdit,
    run,
  };
};
