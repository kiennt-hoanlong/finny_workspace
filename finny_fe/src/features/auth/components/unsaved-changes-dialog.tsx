import { useTranslation } from 'react-i18next';

import { useCloseQuestion, useLeaveQuestionShown } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

interface IUnsavedChangesDialogProps {
  isOpen: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  onStay: () => void;
  onConfirm: () => void;
}

/**
 * Asks before an action drops unsaved input: a change of the working company (FIN-01 UC 4.3, 2a)
 * or a logout (UC 4.1, logout step 3). "Ở lại" keeps the input as it is.
 */
export const UnsavedChangesDialog = ({
  isOpen,
  title,
  description,
  confirmLabel,
  onStay,
  onConfirm,
}: IUnsavedChangesDialogProps) => {
  const { t } = useTranslation('common');
  // Back while this asks: the question about leaving the page takes its place.
  useCloseQuestion(onStay);
  useLeaveQuestionShown(isOpen);

  return (
    <Dialog onOpenChange={onStay} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onStay} variant="outline">
          {t('company.unsaved.stay')}
        </Button>
        <Button onClick={onConfirm}>{confirmLabel}</Button>
      </DialogFooter>
    </Dialog>
  );
};
