import { useTranslation } from 'react-i18next';

import { getPartnerErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { useRemovePartnerOldCodeMutation } from '../use-partner-details';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

interface IRemovePartnerOldCodeDialogProps {
  partnerId: string;
  /** The old code to delete. */
  code: string;
  onClose: () => void;
  /** The code is gone from the partner. */
  onRemoved: () => void;
}

/**
 * "Xóa" of the code of an Excel row (UC 4.3 step 7): "Xóa mã cũ DT00131?", then "Không" and a red
 * "Xóa". It waits for the answer once sent, as the question of another name does.
 */
export const RemovePartnerOldCodeDialog = ({
  partnerId,
  code,
  onClose,
  onRemoved,
}: IRemovePartnerOldCodeDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const removal = useRemovePartnerOldCodeMutation(() => {
    onRemoved();
    toast.showOldCodeRemoved(code);
  });
  const error = removal.isError
    ? {
        title: t('oldCode.removeFailed'),
        text: getPartnerErrorText(removal.error, 'change', t, tCommon),
      }
    : null;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('oldCode.remove')}
      description={t('oldCode.removeDescription')}
      error={error}
      isConfirmDisabled={isPartnerOutOfDate(removal.error)}
      isPending={removal.isPending}
      onCancel={onClose}
      onConfirm={() => removal.mutate({ id: partnerId, input: { code } })}
      pendingLabel={t('oldCode.removing')}
      title={t('oldCode.removeTitle', { code })}
      tone="destructive"
    />
  );
};
