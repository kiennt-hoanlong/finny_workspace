import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Button, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import type { IRefusalLink } from '../refusal-context';

interface INoPermissionDialogProps {
  /** The sentence of a module that has its own (MSG-CHUNG-13), in place of the common one. */
  title?: string;
  /** Shown under the sentence; following it closes the dialog. */
  link?: IRefusalLink;
  onClose: () => void;
}

/** MSG-CHUNG-01 (FIN-01 7.1): tells a user taken away from a page that they may not open it. */
export const NoPermissionDialog = ({ title, link, onClose }: INoPermissionDialogProps) => {
  const { t } = useTranslation('common');

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogHeader>
        <DialogTitle>{title ?? t('forbidden.title')}</DialogTitle>
      </DialogHeader>
      {link ? (
        <Link onClick={onClose} to={link.to}>
          {link.label}
        </Link>
      ) : null}
      <DialogFooter>
        <Button onClick={onClose}>{t('forbidden.close')}</Button>
      </DialogFooter>
    </Dialog>
  );
};
