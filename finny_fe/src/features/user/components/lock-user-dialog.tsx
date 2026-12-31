import { useTranslation } from 'react-i18next';

import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

interface ILockUserDialogProps {
  user: IUserDetail;
  isOpen: boolean;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * FIN-01 UC 4.5, step 3 of "lock": says how many open sessions will end (Figma 736:330307), and
 * reminds of the report viewer role nothing takes away by itself (QT-02 e).
 */
export const LockUserDialog = ({
  user,
  isOpen,
  isPending,
  onCancel,
  onConfirm,
}: ILockUserDialogProps) => {
  const { t } = useTranslation('user');

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('lock.title')}</DialogTitle>
        <DialogDescription className={styles.wrapText}>
          {t('lock.confirm', { name: user.name, sessions: user.openSessionCount })}
        </DialogDescription>
      </DialogHeader>
      {user.isReportViewerWithoutEmployee ? (
        <Callout
          className={styles.wrapCallout}
          title={t('lock.reportViewerReminder')}
          tone="warning"
        />
      ) : null}
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('action.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {isPending ? t('lock.submitting') : t('lock.submit')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
