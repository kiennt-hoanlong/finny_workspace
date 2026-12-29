import { useTranslation } from 'react-i18next';

import { getPartnerErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { useRemovePartnerAliasMutation } from '../use-partner-details';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

interface IRemovePartnerAliasDialogProps {
  partnerId: string;
  /** The alias to delete. */
  name: string;
  onClose: () => void;
  /** The name is gone from the partner. */
  onRemoved: () => void;
}

/**
 * "Xóa" of another name (UC 4.3 step 5): "Xóa tên gọi khác Cty Thiết bị An Phú?", then "Không" and
 * a red "Xóa". Once sent, the deletion cannot be called back, so the dialog waits for it, as the
 * question of deleting an account does.
 */
export const RemovePartnerAliasDialog = ({
  partnerId,
  name,
  onClose,
  onRemoved,
}: IRemovePartnerAliasDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const removal = useRemovePartnerAliasMutation(() => {
    onRemoved();
    toast.showAliasRemoved(name);
  });
  const error = removal.isError
    ? {
        title: t('alias.removeFailed'),
        text: getPartnerErrorText(removal.error, 'change', t, tCommon),
      }
    : null;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('alias.remove')}
      description={t('alias.removeDescription')}
      error={error}
      isConfirmDisabled={isPartnerOutOfDate(removal.error)}
      isPending={removal.isPending}
      onCancel={onClose}
      onConfirm={() => removal.mutate({ id: partnerId, input: { name } })}
      pendingLabel={t('alias.removing')}
      title={t('alias.removeTitle', { name })}
      tone="destructive"
    />
  );
};
