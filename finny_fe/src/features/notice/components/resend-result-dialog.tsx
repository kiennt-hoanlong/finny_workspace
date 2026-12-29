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

import styles from './notice.module.css';

import type { IResendResultText } from '../format';

interface IResendResultDialogProps {
  /** How the press ended; `null` keeps the box closed. */
  result: IResendResultText | null;
  onClose: () => void;
}

/**
 * How one press of "Gửi lại" ended when the notice was not sent (UC-02, "Câu báo lỗi"): what
 * happened on the first line, what to do on the second, and "Đóng".
 */
export const ResendResultDialog = ({ result, onClose }: IResendResultDialogProps) => {
  const { t } = useTranslation('notice');

  return (
    <Dialog onOpenChange={onClose} open={result !== null} role="alertdialog">
      <DialogHeader>
        <AlertTriangleIcon aria-hidden="true" className={styles.resultIcon} />
        <DialogTitle className={styles.wrapText}>{result?.title}</DialogTitle>
        {result?.action ? (
          <DialogDescription className={styles.wrapText}>{result.action}</DialogDescription>
        ) : null}
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('resend.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
