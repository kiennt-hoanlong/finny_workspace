import { useState } from 'react';

import {
  EApiErrorCode,
  EAuditModule,
  EPartnerStatus,
  EPermissionAction,
  isWalkInPartner,
} from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { hasErrorCode, isApiError, useIsMounted } from '@/lib';

import { getPartnerPath, PARTNERS_PATH } from './config';
import { useDeletePartnerMutation } from './hooks';
import { getPartnerErrorText, isPartnerOutOfDate } from './partner-error-text';
import { partnerKeys } from './queries';
import { usePartnerToast } from './use-partner-toast';

import type { IPartner } from '@finny/shared';

import type { IPartnerConfirmDialogError } from './components/partner-confirm-dialog';
import type { TPartnerDetailAction } from './types';

export interface IPartnerDeleteAction {
  /** "Xóa" for the title row. None for a user who may not, a merged partner, nor "Khách lẻ". */
  actions: TPartnerDetailAction[];
  /** "Xóa đối tác {{code}}?" of design 4.8 step 5 shows. */
  isDialogOpen: boolean;
  closeDialog: () => void;
  /** "Xóa" of the dialog. */
  remove: () => void;
  isDeleting: boolean;
  /** Why the dialog's "Xóa" failed: the dialog shows it and stays open. */
  error: IPartnerConfirmDialogError | null;
  /** The partner changed since the page read it: the dialog tells who did, and only closes. */
  isConfirmDisabled: boolean;
  /**
   * UC 4.8 3d, 3a, 3f, 3b: "Xóa" was refused, and the partner can only be stopped. The page shows it
   * under the title row while the partner keeps the status it had then: stopping it, as all of them
   * advise, answers it. `null`: not refused.
   */
  block: TPartnerDeleteBlock | null;
}

/**
 * What keeps the partner, as `detail.deleteBlocked` words it: it is "Khách lẻ" (3d), entries name it
 * (3a), it is the customer of a project (3f), or it took part in a confirmed merge (3b).
 */
export type TPartnerDeleteBlock = 'walkIn' | 'used' | 'projectCustomer' | 'inMerge';

/** The refusals that leave nothing to ask; the dialog shows any other failure. */
const BLOCK_BY_CODE: Partial<Record<EApiErrorCode, TPartnerDeleteBlock>> = {
  [EApiErrorCode.PartnerIsWalkIn]: 'walkIn',
  [EApiErrorCode.PartnerHasEntries]: 'used',
  [EApiErrorCode.PartnerIsProjectCustomer]: 'projectCustomer',
  [EApiErrorCode.PartnerInConfirmedMerge]: 'inMerge',
};

const readBlock = (error: Error): TPartnerDeleteBlock | null =>
  (isApiError(error) ? BLOCK_BY_CODE[error.code] : undefined) ?? null;

/**
 * "Xóa" on the partner page (UC 4.8, design 4.8 step 5): the action of the title row, the question
 * it asks, and what follows. Only a user who holds the Delete cell of FIN-03 at an active working
 * company deletes (QT-19), so `actions` is empty for anyone else, and for a merged partner. Once
 * the partner is gone the page leaves for the list, and "Back" does not lead to it again.
 *
 * `isAsked`: the address of the page is the one of "Xóa". The question opens by itself wherever the
 * button would open it. Refused there, the page stays at the address, to say why. "Khách lẻ" has no
 * button (4.3 1c): its address says at once that it is not deleted (3d).
 */
export const usePartnerDeleteAction = (
  partner: Pick<IPartner, 'id' | 'code' | 'status' | 'source'>,
  isAsked = false,
): IPartnerDeleteAction => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const canDelete = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const isMounted = useIsMounted();
  const leave = (): void => {
    void navigate(PARTNERS_PATH, { replace: true });
  };
  const deletion = useDeletePartnerMutation(() => {
    toast.showDeleted(partner);
    if (isMounted()) leave();
  });
  const mayDelete = canDelete && partner.status !== EPartnerStatus.Merged;
  const isWalkIn = isWalkInPartner(partner);
  const isOffered = mayDelete && !isWalkIn;
  const [isDialogOpen, setIsDialogOpen] = useState(isAsked && isOffered);
  /** The refusal, with the status the partner had when it came. */
  const [blocked, setBlocked] = useState<{ by: TPartnerDeleteBlock; at: EPartnerStatus } | null>(
    isAsked && mayDelete && isWalkIn ? { by: 'walkIn', at: partner.status } : null,
  );
  // Stopped, as advised, or used again: the notice has said what it had to, and stays away
  // when the status comes back.
  if (blocked !== null && blocked.at !== partner.status) setBlocked(null);

  const remove = (): void => {
    deletion.mutate(partner.id, {
      onError: (error) => {
        // There is no such partner: the page has nothing to show.
        if (hasErrorCode(error, EApiErrorCode.NotFound)) {
          leave();
          return;
        }
        const block = readBlock(error);
        // Entries or a merge the page may not show yet: the partner is read again. A block leaves
        // nothing to ask; the dialog says that the partner is merged (3e).
        if (block !== null) {
          setIsDialogOpen(false);
          setBlocked({ by: block, at: partner.status });
        }
        if (block !== null || hasErrorCode(error, EApiErrorCode.PartnerMerged)) {
          void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(partner.id) });
        }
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

  return {
    actions: isOffered ? [action] : [],
    isDialogOpen,
    closeDialog: () => {
      setIsDialogOpen(false);
      // The address would open the question again.
      if (isAsked) void navigate(getPartnerPath(partner.id), { replace: true });
    },
    remove,
    isDeleting: deletion.isPending,
    error: deletion.error
      ? {
          title: t('detail.deleteFailed'),
          text: getPartnerErrorText(deletion.error, 'delete', t, tCommon),
        }
      : null,
    isConfirmDisabled: isPartnerOutOfDate(deletion.error),
    block: blocked?.at === partner.status ? blocked.by : null,
  };
};
