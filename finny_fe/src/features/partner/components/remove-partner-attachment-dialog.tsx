import { useTranslation } from 'react-i18next';

import { getPartnerErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { useRemovePartnerAttachmentMutation } from '../use-partner-attachments';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerAttachment } from '@finny/shared';

interface IRemovePartnerAttachmentDialogProps {
  partnerId: string;
  /** The file to take off. */
  attachment: Pick<IPartnerAttachment, 'id' | 'fileName'>;
  onClose: () => void;
  /** The file is off the partner. */
  onRemoved: () => void;
}

/**
 * "Gỡ tệp khỏi đối tác" (FIN-21 UC-07 A1, Figma 3358:165367): the file leaves this partner and stays
 * in the store, with "Không" and a red "Gỡ".
 */
export const RemovePartnerAttachmentDialog = ({
  partnerId,
  attachment: { id, fileName },
  onClose,
  onRemoved,
}: IRemovePartnerAttachmentDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const removal = useRemovePartnerAttachmentMutation(() => {
    onRemoved();
    toast.showFileRemoved();
  });
  const error = removal.isError
    ? {
        title: t('attachment.removeFailed'),
        text: getPartnerErrorText(removal.error, 'removeFile', t, tCommon),
      }
    : null;

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('attachment.remove')}
      description={t('attachment.removeDescription', { name: fileName })}
      error={error}
      isConfirmDisabled={isPartnerOutOfDate(removal.error)}
      isPending={removal.isPending}
      onCancel={onClose}
      onConfirm={() => removal.mutate({ partnerId, attachmentId: id })}
      pendingLabel={t('attachment.removing')}
      title={t('attachment.removeTitle')}
      tone="destructive"
    />
  );
};
