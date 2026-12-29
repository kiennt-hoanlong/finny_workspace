import { useTranslation } from 'react-i18next';

import { ConfirmQuestionDialog } from '@/features/approval';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LockIcon,
} from '@mindra-ui';

import { useDeactivateVoucherTypeMutation, useDeleteVoucherTypeMutation } from '../hooks';
import { useVoucherTypeErrorText } from '../use-voucher-type-error-text';
import styles from './voucher-type.module.css';

import type { IVoucherType } from '@finny/shared';

interface IVoucherTypeQuestionProps {
  type: IVoucherType;
  onClose: () => void;
  /** Done, and the list read again. */
  onDone: () => void;
}

/** "Ngừng dùng" (luồng ngừng dùng bước 1): asked first (QT-93 d); a refusal stays in it. */
export const VoucherTypeDeactivateDialog = ({
  type,
  onClose,
  onDone,
}: IVoucherTypeQuestionProps) => {
  const { t } = useTranslation('voucherType');
  const errorText = useVoucherTypeErrorText();
  const deactivate = useDeactivateVoucherTypeMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isOpen
      confirmLabel={t('action.deactivate')}
      consequence={t('dialog.deactivateConsequence')}
      errorText={deactivate.error ? errorText(deactivate.error) : null}
      isPending={deactivate.isPending}
      onCancel={onClose}
      onConfirm={() => deactivate.mutate({ id: type.id, expectedUpdatedAt: type.updatedAt })}
      question={t('dialog.deactivateQuestion', { code: type.code })}
    />
  );
};

/** "Xóa" (luồng xóa bước 2): asked first, "Xóa" in red; 2a stays in the question. */
export const VoucherTypeDeleteDialog = ({ type, onClose, onDone }: IVoucherTypeQuestionProps) => {
  const { t } = useTranslation('voucherType');
  const errorText = useVoucherTypeErrorText();
  const remove = useDeleteVoucherTypeMutation(onDone);

  return (
    <ConfirmQuestionDialog
      isDestructive
      isOpen
      confirmLabel={t('action.delete')}
      consequence={t('dialog.deleteConsequence')}
      errorText={remove.error ? errorText(remove.error) : null}
      isPending={remove.isPending}
      onCancel={onClose}
      onConfirm={() => remove.mutate({ id: type.id, expectedUpdatedAt: type.updatedAt })}
      question={t('dialog.deleteQuestion', { code: type.code })}
    />
  );
};

interface ISystemTypeDialogProps {
  type: IVoucherType;
  /** The press refused: "Ngừng dùng" or "Xóa". */
  action: 'deactivate' | 'delete';
  /** Why: Phiếu kế toán (3f) or, for "Xóa", a type already used (Xóa 2a). */
  reason: 'system' | 'used';
  onClose: () => void;
}

/**
 * 3f, Ngừng dùng 1a, Xóa 2b (QT-76; Figma 1476:326207): Phiếu kế toán is never stopped or
 * deleted. The lock, "Chưa xóa được loại chứng từ PKT", the sentence of 3f and "Đóng". The same box
 * answers Xóa 2a for a type already used (QT-02).
 */
export const SystemVoucherTypeDialog = ({
  type,
  action,
  reason,
  onClose,
}: ISystemTypeDialogProps) => {
  const { t } = useTranslation('voucherType');
  const titleKey =
    action === 'delete' ? 'dialog.systemDeleteTitle' : 'dialog.systemDeactivateTitle';

  return (
    <Dialog open className={styles.dialog} onOpenChange={onClose}>
      <DialogHeader>
        <LockIcon aria-hidden="true" className={styles.blockedIcon} />
        <DialogTitle>{t(titleKey, { code: type.code })}</DialogTitle>
        <DialogDescription>
          {t(reason === 'used' ? 'error.VOUCHER_TYPE_IN_USE' : 'error.VOUCHER_TYPE_SYSTEM')}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose} variant="outline">
          {t('action.close')}
        </Button>
      </DialogFooter>
    </Dialog>
  );
};
