import { useTranslation } from 'react-i18next';

import {
  AlertTriangleIcon,
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import styles from './lark-link.module.css';

import type { ILarkLinkMessage } from '../format';

interface ILarkLinkMessageDialogProps {
  /** `null` keeps the box closed. */
  message: ILarkLinkMessage | null;
  onClose: () => void;
}

/**
 * Why a link was not saved or removed, or what is left to do (FIN-04 UC-03, "Câu báo lỗi"): what
 * happened on the first line, what to do on the second, and "Đóng".
 */
export const LarkLinkMessageDialog = ({ message, onClose }: ILarkLinkMessageDialogProps) => {
  const { t } = useTranslation('larkLink');

  return (
    <Dialog onOpenChange={onClose} open={message !== null} role="alertdialog">
      <DialogHeader>
        <AlertTriangleIcon aria-hidden="true" className={styles.messageIcon} />
        <DialogTitle className={styles.wrapText}>{message?.title}</DialogTitle>
        {message?.action ? (
          <DialogDescription className={styles.wrapText}>{message.action}</DialogDescription>
        ) : null}
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
