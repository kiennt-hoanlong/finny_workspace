import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { useDeleteDepartmentMutation } from '../hooks';
import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

interface IDeleteDepartmentDialogProps {
  department: IDepartment;
  isOpen: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * FIN-01 UC 4.7, step 6 (Figma 739:97021). A department in use (6a) has no sentence yet: the
 * dialog stays as it is (plan B1).
 */
export const DeleteDepartmentDialog = ({
  department,
  isOpen,
  onClose,
  onDeleted,
}: IDeleteDepartmentDialogProps) => {
  const { t } = useTranslation('department');
  const { mutate, isPending } = useDeleteDepartmentMutation();

  const handleConfirm = (): void => mutate(department.id, { onSuccess: onDeleted });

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
