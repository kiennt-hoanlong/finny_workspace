import { useTranslation } from 'react-i18next';

import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerConfirmDialogError } from './partner-confirm-dialog';

interface IDeactivatePartnerDialogProps {
  /** The partner's code, which the question names. */
  code: string;
  /** The change was sent: the dialog waits for it. */
  isPending: boolean;
  error: IPartnerConfirmDialogError | null;
  onConfirm: () => void;
  /** "Không", Escape or a click outside: nothing is sent. */
  onCancel: () => void;
}

/**
 * "Ngừng dùng DT00131?" (UC 4.8, step 1), with "Không" and "Ngừng dùng". The design draws only
 * the question asked when a balance remains (1a), which Release 0 has no balances for, so this
 * one follows the spec: its button keeps the primary colour, as the red ones are listed in
 * examples-and-nfr. `usePartnerStatusAction` sends the change.
 */
export const DeactivatePartnerDialog = ({
  code,
  isPending,
  error,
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
      isPending={isPending}
      onCancel={onCancel}
      onConfirm={onConfirm}
      pendingLabel={t('form.saving')}
      title={t('detail.deactivateTitle', { code })}
    />
  );
};
