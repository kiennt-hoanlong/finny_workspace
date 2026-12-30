import { useTranslation } from 'react-i18next';

import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IDeletePartnerDialogProps {
  /** The partner's code, which the question names. */
  code: string;
  /** The deletion was sent: the dialog waits for it. */
  isPending: boolean;
  error: IPartnerConfirmDialogError | null;
  /** The same command could only be refused again (`isPartnerOutOfDate`). */
  isConfirmDisabled?: boolean;
  onConfirm: () => void;
  /** "Không", Escape or a click outside: nothing is sent. */
  onCancel: () => void;
}

/**
 * "Xóa đối tác DT00131?" (UC 4.8, step 3; design 4.8 step 5): what goes with the partner and cannot
 * be undone, then "Không" and a red "Xóa". `usePartnerDeleteAction` sends the deletion.
 */
export const DeletePartnerDialog = ({
  code,
  isPending,
  error,
  isConfirmDisabled,
  onConfirm,
  onCancel,
}: IDeletePartnerDialogProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('detail.delete')}
      description={t('detail.deleteDescription')}
      error={error}
      isConfirmDisabled={isConfirmDisabled}
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      pendingLabel={t('detail.deleting')}
      title={t('detail.deleteTitle', { code })}
      tone="destructive"
    />
  );
};
