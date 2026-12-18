import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

interface IRecalculateDialogProps {
  isOpen: boolean;
  /** The working company, named in the question. */
  company: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Bước 10 (Figma 1475:295322): asks before the balances of every period are recalculated. */
export const RecalculateDialog = ({
  isOpen,
  company,
  onCancel,
  onConfirm,
}: IRecalculateDialogProps) => {
  const { t } = useTranslation('reconciliation');

  return (
    <Dialog onOpenChange={onCancel} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('dialog.title')}</DialogTitle>
        <DialogDescription>{t('dialog.description', { company })}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onCancel} variant="outline">
          {t('dialog.cancel')}
        </Button>
        <Button onClick={onConfirm}>{t('dialog.confirm')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
