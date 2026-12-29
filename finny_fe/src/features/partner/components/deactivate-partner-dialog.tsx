import { useTranslation } from 'react-i18next';

import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IDeactivatePartnerDialogProps {
  /** The partner's code, which the question names. */
  code: string;
  /** The change was sent: the dialog waits for it. */
  isPending: boolean;
  error: IPartnerConfirmDialogError | null;
  /** The same command could only be refused again (`isPartnerOutOfDate`). */
  isConfirmDisabled?: boolean;
  onConfirm: () => void;
  /** "Không", Escape or a click outside: nothing is sent. */
  onCancel: () => void;
}

/**
 * "Ngừng dùng đối tác DT00131?" (UC 4.8, step 1), with "Không" and "Ngừng dùng", whose button keeps
 * the primary colour: it is none of the red ones of FIN-03. `usePartnerStatusAction` sends the
 * change.
 */
export const DeactivatePartnerDialog = ({
  code,
  isPending,
  error,
  isConfirmDisabled,
  onConfirm,
  onCancel,
}: IDeactivatePartnerDialogProps) => {
  const { t } = useTranslation('partner');

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('detail.deactivate')}
      description={t('detail.deactivateDescription')}
      error={error}
      isConfirmDisabled={isConfirmDisabled}
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      pendingLabel={t('form.saving')}
      title={t('detail.deactivateTitle', { code })}
    />
  );
};
