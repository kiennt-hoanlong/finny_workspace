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
  /** The roles of the pair; `null` closes the dialog. */
  pair: { accounting: string; cashier: string } | null;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The question of 3d (FIN-01 UC 4.9, QT-36; Figma 736:264859): the company allows an accounting
 * role with Cashier, so the save asks before it goes through.
 */
export const DualRoleDialog = ({ pair, isPending, onCancel, onConfirm }: IDualRoleDialogProps) => {
  const { t } = useTranslation('role');

  return (
    <Dialog onOpenChange={onCancel} open={pair !== null}>
      <DialogHeader>
        <DialogTitle>{t('assign.dualRole.title')}</DialogTitle>
        <DialogDescription className={styles.wrap}>
          {pair ? t('assign.dualRole.question', pair) : null}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter className={styles.footer}>
        <Button onClick={onCancel} variant="outline">
          {t('assign.dualRole.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm}>
          {t('assign.dualRole.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
