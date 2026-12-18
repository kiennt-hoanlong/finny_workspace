import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LockIcon,
} from '@mindra-ui';

import styles from './cash-flow.module.css';

/** The lock over the title (Figma 1475:298581). */
const LOCK_SIZE = 20;

interface IForbiddenDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * "Không có quyền" (Figma 1475:298581): a change refused because the user no longer holds "Ghi
 * sổ" of FIN-13, taken away after the page was read (chốt 6b D1).
 */
export const ForbiddenDialog = ({ isOpen, onClose }: IForbiddenDialogProps) => {
  const { t } = useTranslation('cashFlow');
  return (
    <Dialog onOpenChange={onClose} open={isOpen}>
      <DialogHeader>
        <LockIcon className={styles.lockMark} size={LOCK_SIZE} />
        <DialogTitle>{t('forbidden.title')}</DialogTitle>
        <DialogDescription>{t('forbidden.description')}</DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('form.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
