import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './entry-actions.module.css';

interface IDeleteDraftDialogProps {
  isPending: boolean;
  /** Why the last "Xóa" failed, translated: the dialog shows it and stays open. */
  error: string | null;
  onConfirm: () => void;
  /** "Không", Escape or a click outside: nothing is sent. Never while the request runs. */
  onCancel: () => void;
}

/** Figma 743:109541: "Xóa bút toán nháp này?". A draft has no number, so it goes for good. */
export const DeleteDraftDialog = ({
  isPending,
  error,
  onConfirm,
  onCancel,
}: IDeleteDraftDialogProps) => {
  const { t } = useTranslation('journal');
  useFocusAfterSend(isPending);
  const handleOpenChange = (): void => {
    if (!isPending) onCancel();
  };

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogHeader>
        <DialogTitle>{t('entryActions.deleteDialog.title')}</DialogTitle>
        <DialogDescription>{t('entryActions.deleteDialog.body')}</DialogDescription>
      </DialogHeader>
      {error ? (
        <Callout title={t('entryActions.deleteDialog.failed')} tone="destructive">
          {error}
        </Callout>
      ) : null}
      <DialogFooter className={styles.footer}>
        <Button disabled={isPending} onClick={onCancel} variant="outline">
          {t('entryActions.deleteDialog.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {isPending
            ? t('entryActions.deleteDialog.pending')
            : t('entryActions.deleteDialog.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
