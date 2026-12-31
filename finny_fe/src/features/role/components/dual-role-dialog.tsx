import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './company-roles.module.css';

interface IDualRoleDialogProps {
  /** The question; `null` closes the dialog. */
  text: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The question of 3d and 3g (FIN-01 UC 4.9, QT-36, QT-45.1; Figma 736:264859): the company allows
 * the pair of roles, and "Vẫn gán" keeps the role in the choice. Nothing is saved yet.
 */
export const DualRoleDialog = ({ text, onCancel, onConfirm }: IDualRoleDialogProps) => {
  const { t } = useTranslation('role');

  return (
    <Dialog onOpenChange={onCancel} open={text !== null}>
      <DialogHeader>
        <DialogTitle>{t('assign.dualRole.title')}</DialogTitle>
        <DialogDescription className={styles.wrap}>{text}</DialogDescription>
      </DialogHeader>
      <DialogFooter className={styles.footer}>
        <Button onClick={onCancel} variant="outline">
          {t('assign.dualRole.cancel')}
        </Button>
        <Button onClick={onConfirm}>{t('assign.dualRole.confirm')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
