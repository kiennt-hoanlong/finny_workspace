import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { useDeleteDepartmentMutation, useDepartmentToast } from '../hooks';
import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

interface IDeleteDepartmentDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: () => void;
  /** The delete was refused: the toast says why. */
  onRefused: () => void;
}

/**
 * FIN-01 UC 4.7, step 6 (Figma 739:97021). A deleted department is named in a toast (824:14403);
 * a refusal, such as a department in use (6a, 824:14633), closes the dialog and shows a red toast.
 */
export const DeleteDepartmentDialog = ({
  department,
  isOpen,
  onClose,
  onDeleted,
  onRefused,
}: IDeleteDepartmentDialogProps) => {
  const { t } = useTranslation('department');
  const { mutate, isPending } = useDeleteDepartmentMutation();
  const { showDone, showRefusal } = useDepartmentToast();

  const handleConfirm = (): void =>
    mutate(department.id, {
      onSuccess: () => {
        showDone('toast.deleted', department);
        onDeleted();
      },
      onError: (error) => {
        onRefused();
        showRefusal(error);
      },
    });

  return (
    <Dialog onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('delete.title')}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('delete.confirm', { name: department.name })}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={isPending} onClick={handleConfirm} variant="destructive">
          {t('action.delete')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
