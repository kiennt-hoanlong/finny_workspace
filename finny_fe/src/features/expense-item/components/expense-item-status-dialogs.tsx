import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import { useToast } from '@mindra-ui';

import { useDeleteExpenseItemMutation, useExpenseItemStatusMutation } from '../hooks';
import { useExpenseItemErrorText } from '../use-expense-item-error-text';

import type { IExpenseItem } from '@finny/shared';

interface IExpenseItemQuestionProps {
  item: IExpenseItem;
  onClose: () => void;
}

interface IExpenseItemDeactivateDialogProps extends IExpenseItemQuestionProps {
  /** Stopped, and the catalogue read again. */
  onDone: (saved: IExpenseItem) => void;
}

interface IExpenseItemDeleteDialogProps extends IExpenseItemQuestionProps {
  /** Deleted, and the catalogue read again. */
  onDone: () => void;
}

/** "Ngừng dùng" (4.9 luồng ngừng dùng 1): asked first (QT-93 d); 1a, 1c stay in the question. */
export const ExpenseItemDeactivateDialog = ({
  item,
  onClose,
  onDone,
}: IExpenseItemDeactivateDialogProps) => {
  const { t } = useTranslation('expenseItem');
  const errorText = useExpenseItemErrorText();
  const deactivate = useExpenseItemStatusMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={onClose}
      onConfirm={() => deactivate.mutate({ id: item.id, action: 'deactivate' })}
      question={t('dialog.deactivateQuestion', { code: item.code })}
    />
  );
};

/**
 * "Xóa" (4.8 luồng xóa 2): asked first, "Xóa" in red. 2a, 2b, 2c close the question and say why in
 * the corner (Figma 752:28910).
 */
export const ExpenseItemDeleteDialog = ({
  item,
  onClose,
  onDone,
}: IExpenseItemDeleteDialogProps) => {
  const { t } = useTranslation('expenseItem');
  const { showToast } = useToast();
  const errorText = useExpenseItemErrorText();
  const remove = useDeleteExpenseItemMutation(onDone);
  const refusalKey = item.level === 1 ? 'notice.groupNotDeleted' : 'notice.notDeleted';

  const handleConfirm = (): void =>
    remove.mutate(item.id, {
      onError: (error) => {
        showToast(t(refusalKey, { code: item.code }), 'destructive', errorText(error));
        onClose();
      },
    });

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      isPending={remove.isPending}
      onCancel={onClose}
      onConfirm={handleConfirm}
      question={t('dialog.deleteQuestion', { code: item.code })}
    />
  );
};
