import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { composeRaisedList } from '../account-view';

import type { IPendingRaise } from '../use-account-edit-save';

interface IAccountRaiseDialogProps {
  code: string;
  raise: IPendingRaise | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** Issue #5, #14: names the children a stricter level raises before "Sửa" saves it (QT-81 c). */
export const AccountRaiseDialog = ({
  code,
  raise,
  onConfirm,
  onClose,
}: IAccountRaiseDialogProps) => {
  const { t } = useTranslation('account');
  if (!raise) return null;
  const level = t(`control.${raise.level}`);
  const total = raise.codes.length + raise.otherCompanyCount;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>
          {t('dialog.raiseTitle', {
            code,
            level,
            count: total,
            total,
            list: composeRaisedList(raise, t),
          })}
        </DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.no')}
        </Button>
        <Button onClick={onConfirm}>{t('action.raiseAndSave')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
