import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

interface IEndOwnSessionDialogProps {
  isOpen: boolean;
  isPending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** K1c (UC 4.12; Figma 736:310692): ending the session in use logs the user out. */
export const EndOwnSessionDialog = ({
  isOpen,
  isPending,
  onCancel,
  onConfirm,
}: IEndOwnSessionDialogProps) => {
  const { t } = useTranslation('accessReview');

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('sessions.endOwn.title')}</DialogTitle>
        <DialogDescription>{t('sessions.endOwn.question')}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('sessions.endOwn.cancel')}
        </Button>
        <Button disabled={isPending} onClick={onConfirm} variant="destructive">
          {t('sessions.endOwn.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
