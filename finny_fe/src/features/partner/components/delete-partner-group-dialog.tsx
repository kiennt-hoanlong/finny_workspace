import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { hasErrorCode } from '@/lib';

import { getPartnerGroupErrorText, isPartnerOutOfDate } from '../partner-error-text';
import { useDeletePartnerGroupMutation } from '../use-partner-groups';
import { usePartnerToast } from '../use-partner-toast';
import { PartnerConfirmDialog } from './partner-confirm-dialog';

import type { IPartnerGroup } from '@finny/shared';

interface IDeletePartnerGroupDialogProps {
  group: IPartnerGroup;
  onClose: () => void;
  onDeleted: () => void;
}

/**
 * "Xóa" of a group without partners: "Xóa nhóm VT? Việc này không hoàn tác được", then "Không" and a
 * red "Xóa" (UC 4.1 step 8). Sending again is of no use once the group changed, went or took a
 * partner.
 */
export const DeletePartnerGroupDialog = ({
  group,
  onClose,
  onDeleted,
}: IDeletePartnerGroupDialogProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const { mutate, isPending, error } = useDeletePartnerGroupMutation(() => {
    onDeleted();
    toast.showGroupDeleted(group);
  });

  return (
    <PartnerConfirmDialog
      cancelLabel={t('detail.confirmNo')}
      confirmLabel={t('group.delete')}
      isPending={isPending}
      onCancel={onClose}
      onConfirm={() => mutate(group)}
      pendingLabel={t('group.deleting')}
      title={t('group.deleteQuestion', { code: group.code })}
      tone="destructive"
      error={
        error
          ? {
              title: t('group.deleteFailed'),
              text: getPartnerGroupErrorText(error, 'delete', t, tCommon),
            }
          : null
      }
      isConfirmDisabled={
        isPartnerOutOfDate(error) || hasErrorCode(error, EApiErrorCode.PartnerGroupHasPartners)
      }
    />
  );
};
