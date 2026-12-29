import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import { hasErrorCode } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LockIcon,
} from '@mindra-ui';

import { useDeleteProjectMutation, useProjectStatusMutation } from '../hooks';
import { useProjectErrorText } from '../use-project-error-text';
import styles from './project.module.css';

import type { IProject } from '@finny/shared';

/** The lock over the title (Figma 1481:48884). */
const LOCK_SIZE = 20;

interface IProjectQuestionProps {
  project: IProject;
  onClose: () => void;
  /** Done, and the projects read again. */
  onDone: () => void;
}

/** "Đóng dự án" (bước 4): asked first, primary button (QT-93 d); a refusal stays in the question. */
export const ProjectCloseDialog = ({ project, onClose, onDone }: IProjectQuestionProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const close = useProjectStatusMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.close')}
      consequence={t('dialog.closeConsequence')}
      errorText={close.error ? errorText(close.error) : null}
      isPending={close.isPending}
      onCancel={onClose}
      question={t('dialog.closeQuestion', { code: project.code })}
      onConfirm={() =>
        close.mutate({ id: project.id, action: 'close', expectedUpdatedAt: project.updatedAt })
      }
    />
  );
};

interface IProjectDeleteDialogProps extends IProjectQuestionProps {
  /** 5a: the project turned out used; Figma 1481:48884 says so in a dialog of its own. */
  onBlocked: () => void;
}

/** "Xóa" (bước 5): asked first, "Xóa" in red (QT-93 d). */
export const ProjectDeleteDialog = ({
  project,
  onClose,
  onDone,
  onBlocked,
}: IProjectDeleteDialogProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const remove = useDeleteProjectMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('dialog.deleteQuestion', { code: project.code })}
      onConfirm={() =>
        remove.mutate(
          { id: project.id, expectedUpdatedAt: project.updatedAt },
          {
            onError: (error) => {
              if (hasErrorCode(error, EApiErrorCode.ProjectInUse)) onBlocked();
            },
          },
        )
      }
    />
  );
};

/** 5a (Figma 1481:48884): the project is used, so it is closed instead of deleted. */
export const ProjectDeleteBlockedDialog = ({
  project,
  onClose,
}: Pick<IProjectQuestionProps, 'project' | 'onClose'>) => {
  const { t } = useTranslation('project');
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon className={styles.lockMark} size={LOCK_SIZE} />
        <DialogTitle>{t('dialog.deleteBlockedTitle', { code: project.code })}</DialogTitle>
        <DialogDescription>{t(`error.${EApiErrorCode.ProjectInUse}`)}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.dismiss')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
