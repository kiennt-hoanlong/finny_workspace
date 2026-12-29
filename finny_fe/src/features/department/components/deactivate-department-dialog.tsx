import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './department.module.css';

import type { IDepartment } from '@finny/shared';

interface IDeactivateDepartmentDialogProps {
  /** The department asked about; `null` while nothing is asked. */
  department: IDepartment | null;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (department: IDepartment) => void;
}

/** FIN-01 UC 4.7, step 5: the question before a department stops, once 5a and 5c let it. */
export const DeactivateDepartmentDialog = ({
  department,
  isPending,
  onClose,
  onConfirm,
}: IDeactivateDepartmentDialogProps) => {
  const { t } = useTranslation('department');
  if (!department) return null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle className={styles.wrapText}>
          {t('deactivate.title', { name: department.name })}
        </DialogTitle>
        <DialogDescription>{t('deactivate.description')}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('deactivate.cancel')}
        </Button>
        <Button disabled={isPending} onClick={() => onConfirm(department)} variant="destructive">
          {t('action.deactivate')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
