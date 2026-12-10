import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

interface ILeaveMatrixDialogProps {
  isOpen: boolean;
  count: number;
  roleName: string;
  onStay: () => void;
  onLeave: () => void;
}

/** 5a of FIN-01 UC 4.11 (Figma 739:107991): leaving drops the cells not saved. */
export const LeaveMatrixDialog = ({
  isOpen,
  count,
  roleName,
  onStay,
  onLeave,
}: ILeaveMatrixDialogProps) => {
  const { t } = useTranslation('role');

  return (
    <Dialog onOpenChange={onStay} open={isOpen}>
      <DialogHeader>
        <DialogTitle>{t('matrix.leave.title')}</DialogTitle>
        <DialogDescription>
          {t('matrix.leave.description', { count, role: roleName })}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onStay} variant="outline">
          {t('matrix.leave.stay')}
        </Button>
        <Button onClick={onLeave} variant="destructive">
          {t('matrix.leave.confirm')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
