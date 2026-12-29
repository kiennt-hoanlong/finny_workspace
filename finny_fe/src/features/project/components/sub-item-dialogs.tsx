import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';

import { useDeleteSubItemMutation, useSubItemStatusMutation } from '../hooks';
import { getRowAfterRemoval } from '../project-view';
import { useProjectErrorText } from '../use-project-error-text';
import { SubItemFormDialog } from './sub-item-form-dialog';

import type { IProjectDetail, IProjectSubItem } from '@finny/shared';

import type { TSubItemDialog } from '../use-sub-item-actions';

interface ISubItemQuestionProps {
  projectId: string;
  subItem: IProjectSubItem;
  onClose: () => void;
  onDone: () => void;
}

/** "Ngừng dùng" (bước 3): asked first, primary button (QT-93 d). */
const SubItemDeactivateDialog = ({
  projectId,
  subItem,
  onClose,
  onDone,
}: ISubItemQuestionProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const deactivate = useSubItemStatusMutation(onDone);
  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateSubItemConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={onClose}
      question={t('dialog.deactivateSubItemQuestion', { name: subItem.name })}
      onConfirm={() =>
        deactivate.mutate({
          projectId,
          subItemId: subItem.id,
          action: 'deactivate',
          expectedUpdatedAt: subItem.updatedAt,
        })
      }
    />
  );
};

/** "Xóa" (bước 3): asked first, "Xóa" in red (QT-93 d). */
const SubItemDeleteDialog = ({ projectId, subItem, onClose, onDone }: ISubItemQuestionProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const remove = useDeleteSubItemMutation(onDone);
  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      question={t('dialog.deleteSubItemQuestion', { name: subItem.name })}
      onConfirm={() =>
        remove.mutate({ projectId, subItemId: subItem.id, expectedUpdatedAt: subItem.updatedAt })
      }
    />
  );
};

interface ISubItemDialogsProps {
  project: IProjectDetail;
  dialog: TSubItemDialog;
  onClose: () => void;
  onDone: (notice: string, selectedId: string | null) => void;
}

/** The dialog open over the sub items, if any (QT-93 a to c once done). */
export const SubItemDialogs = ({ project, dialog, onClose, onDone }: ISubItemDialogsProps) => {
  const { t } = useTranslation('project');
  if (dialog === null) return null;
  if (dialog.kind === 'add' || dialog.kind === 'edit') {
    const subItem = dialog.kind === 'edit' ? dialog.subItem : null;
    return (
      <SubItemFormDialog
        onClose={onClose}
        project={project}
        subItem={subItem}
        onSaved={(saved) =>
          onDone(
            subItem
              ? t('notice.subItemSaved', { name: saved.name })
              : t('notice.subItemAdded', { name: saved.name, projectCode: project.code }),
            saved.id,
          )
        }
      />
    );
  }
  const { subItem } = dialog;
  const props = { projectId: project.id, subItem, onClose };
  if (dialog.kind === 'deactivate') {
    return (
      <SubItemDeactivateDialog
        {...props}
        onDone={() => onDone(t('notice.subItemDeactivated', { name: subItem.name }), subItem.id)}
      />
    );
  }
  return (
    <SubItemDeleteDialog
      {...props}
      onDone={() =>
        onDone(
          t('notice.subItemDeleted', { name: subItem.name }),
          getRowAfterRemoval(project.subItems, subItem.id),
        )
      }
    />
  );
};
