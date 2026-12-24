import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

interface IAccountParentEntriesDialogProps {
  parentCode: string;
  /** The code of the child; `null` closes the dialog. */
  childCode: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** UC 4.2 nhánh 4d (QT-09 b, QT-93 d): the parent has entries and takes no new one from now on. */
export const AccountParentEntriesDialog = ({
  parentCode,
  childCode,
  onConfirm,
  onClose,
}: IAccountParentEntriesDialogProps) => {
  const { t } = useTranslation('account');
  if (childCode === null) return null;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>
          {t('dialog.parentEntriesTitle', { parent: parentCode, child: childCode })}
        </DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.no')}
        </Button>
        <Button onClick={onConfirm}>{t('action.addAnyway')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
