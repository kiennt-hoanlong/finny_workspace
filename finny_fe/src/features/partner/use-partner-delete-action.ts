import { useState } from 'react';

import { EApiErrorCode, EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { getErrorTextKey, hasErrorCode } from '@/lib';

import { PARTNERS_PATH } from './config';
import { useDeletePartnerMutation } from './hooks';
import { partnerKeys } from './queries';

import type { IPartner } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { IPartnerConfirmDialogError } from './components/partner-confirm-dialog';
import type { TPartnerDetailAction } from './types';

export interface IPartnerDeleteAction {
  /** "Xóa" for the title row. None for a user who may not, nor for a merged partner. */
  actions: TPartnerDetailAction[];
  /** "Xóa {{code}}?" of design 4.8 step 5 shows. */
  isDialogOpen: boolean;
  closeDialog: () => void;
  /** "Xóa" of the dialog. */
  remove: () => void;
  isDeleting: boolean;
  /** Why the dialog's "Xóa" failed: the dialog shows it and stays open. */
  error: IPartnerConfirmDialogError | null;
  /**
   * UC 4.8 3b: "Xóa" was refused, the partner having taken part in a confirmed merge. The page
   * shows it under the title row while the partner keeps the status it had then: stopping it, as
   * 3b advises, answers it.
   */
  isBlocked: boolean;
}

/**
 * 4a when the deletion itself failed, which the server undid whole. A refusal, a timeout or a
 * lost connection has the common words: after a timeout the partner may well be gone.
 */
const describeError = (error: Error, t: TFunction<'partner'>): IPartnerConfirmDialogError => {
  const key = getErrorTextKey(error);
  return {
    title: t('detail.deleteFailed'),
    text: key === 'error.unexpected' ? t('detail.deleteRolledBack') : t(key, { ns: 'common' }),
  };
};

/**
 * "Xóa" on the partner page (UC 4.8, design 4.8 step 5): the action of the title row, the question
 * it asks, and what follows. Only a user who holds the Delete cell of FIN-03 at an active working
 * company deletes (QT-19), so `actions` is empty for anyone else, and for a merged partner. Once
 * the partner is gone the page leaves for the list, and "Back" does not lead to it again.
 */
export const usePartnerDeleteAction = (
  partner: Pick<IPartner, 'id' | 'status'>,
): IPartnerDeleteAction => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canDelete = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const deletion = useDeletePartnerMutation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  /** The status the partner had when 3b came, or `null`. */
  const [blockedAt, setBlockedAt] = useState<EPartnerStatus | null>(null);
  // Stopped, as 3b advises, or used again: the notice has said what it had to, and stays away
  // when the status comes back.
  if (blockedAt !== null && blockedAt !== partner.status) setBlockedAt(null);

  const leave = (): void => {
    void navigate(PARTNERS_PATH, { replace: true });
  };

  const remove = (): void => {
    deletion.mutate(partner.id, {
      onSuccess: leave,
      onError: (error) => {
        // Deleted elsewhere, or by a try that ran out of time: what the user asked for is done.
        if (hasErrorCode(error, EApiErrorCode.NotFound)) {
          leave();
          return;
        }
        if (
          !hasErrorCode(error, EApiErrorCode.PartnerInConfirmedMerge, EApiErrorCode.PartnerMerged)
        ) {
          return;
        }
        // A merge the page may not show yet: nothing is left to ask, and the partner is read
        // again. A merged one has no action left.
        setIsDialogOpen(false);
        if (hasErrorCode(error, EApiErrorCode.PartnerInConfirmedMerge)) {
          setBlockedAt(partner.status);
        }
        void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(partner.id) });
      },
    });
  };

  const action: TPartnerDetailAction = {
    id: 'delete',
    label: t('detail.delete'),
    buttonFrom: 'tablet',
    isDestructive: true,
    onSelect: () => {
      deletion.reset();
      setIsDialogOpen(true);
    },
  };
  const isOffered = canDelete && partner.status !== EPartnerStatus.Merged;

  return {
    actions: isOffered ? [action] : [],
    isDialogOpen,
    closeDialog: () => {
      setIsDialogOpen(false);
    },
    remove,
    isDeleting: deletion.isPending,
    error: deletion.error ? describeError(deletion.error, t) : null,
    isBlocked: blockedAt === partner.status,
  };
};
