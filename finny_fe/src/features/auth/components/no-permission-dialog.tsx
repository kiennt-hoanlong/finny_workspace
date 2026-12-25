import { useTranslation } from 'react-i18next';

import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

interface INoPermissionDialogProps {
  onClose: () => void;
}

/** MSG-CHUNG-01 (FIN-01 7.1): tells a user taken away from a page that they may not open it. */
export const NoPermissionDialog = ({ onClose }: INoPermissionDialogProps) => {
  const { t } = useTranslation('common');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{t('forbidden.title')}</DialogTitle>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose}>{t('forbidden.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
