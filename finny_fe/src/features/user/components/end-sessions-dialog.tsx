import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

interface IEndSessionsDialogProps {
  user: IUserDetail;
  isOpen: boolean;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** The question of K1d (FIN-01 UC 4.12; Figma 736:311890): how many open sessions will end. */
export const EndSessionsDialog = ({
  user,
  isOpen,
  isPending,
  onCancel,
  onConfirm,
}: IEndSessionsDialogProps) => {
  const { t } = useTranslation('role');

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('endSessions.action')}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('endSessions.question', { count: user.openSessionCount, name: user.name })}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('endSessions.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {t('endSessions.submit')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
