import { useTranslation } from 'react-i18next';

import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './partner-read-dialog.module.css';

import type { ReactNode } from 'react';

interface IPartnerReadDialogProps {
  title: string;
  /** The line under the title. */
  details: string;
  onClose: () => void;
  children: ReactNode;
}

/**
 * A dialog of the partner page that is only read (Figma 3426:1090778, 3427:693444): its title over a
 * rule, what it shows, which scrolls when it is long, and "Đóng".
 */
export const PartnerReadDialog = ({
  title,
  details,
  onClose,
  children,
}: IPartnerReadDialogProps) => {
  const { t } = useTranslation('partner');

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader className={styles.header}>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className={styles.details}>{details}</DialogDescription>
      </DialogHeader>
      <div className={styles.body}>{children}</div>
      <DialogFooter className={styles.footer}>
        <Button onClick={onClose} variant="outline">
          {t('history.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
