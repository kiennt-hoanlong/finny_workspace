import { useState } from 'react';

import { EApiErrorCode, EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';
import { hasErrorCode, useIsMounted } from '@/lib';

import { getPartnerPath } from './config';
import { useUpdatePartnerMutation } from './hooks';
import { getPartnerErrorText, isPartnerOutOfDate } from './partner-error-text';
import { partnerKeys } from './queries';
import { usePartnerToast } from './use-partner-toast';

import type { IPartner, TPartnerEditableStatus } from '@finny/shared';

import type { IPartnerConfirmDialogError } from './components/partner-confirm-dialog';
import type { TPartnerCommand } from './partner-error-text';
import type { TPartnerDetailAction } from './types';

export interface IPartnerStatusAction {
  /** "Ngừng dùng", or "Dùng lại" for a partner not in use. None for a user who may not. */
  actions: TPartnerDetailAction[];
  /** "Ngừng dùng đối tác {{code}}?" shows. "Dùng lại" asks nothing (UC 4.8, step 2). */
  isDialogOpen: boolean;
  closeDialog: () => void;
  /** "Ngừng dùng" of the dialog. */
  deactivate: () => void;
  isDeactivating: boolean;
  /** Why the dialog's "Ngừng dùng" failed: the dialog shows it and stays open. */
  deactivateError: IPartnerConfirmDialogError | null;
  /** The partner changed since the page read it: the dialog tells who did, and only closes. */
  isConfirmDisabled: boolean;
  /** Why "Dùng lại" failed: it has no dialog, so the page shows it under the title row. */
  activateError: IPartnerConfirmDialogError | null;
}

/**
 * "Ngừng dùng" and "Dùng lại" on the partner page (UC 4.8, design 4.8 step 2): the action of the
 * title row, whose words follow the status, and the question "Ngừng dùng" asks first. Only a user
 * who holds the Delete cell of FIN-03 at an active working company changes a status (QT-19), so
 * `actions` is empty for anyone else, and for a merged partner, which no longer changes.
 *
 * `isAsked`: the address of the page is the one of "Ngừng dùng". The question opens by itself
 * wherever the button would open it, so not for a partner that is not in use already.
 */
export const usePartnerStatusAction = (
  partner: Pick<IPartner, 'id' | 'code' | 'status' | 'updatedAt'>,
  isAsked = false,
): IPartnerStatusAction => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isMounted = useIsMounted();
  const canChange = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const [isDialogOpen, setIsDialogOpen] = useState(
    isAsked && canChange && partner.status === EPartnerStatus.Active,
  );
  const closeDialog = (): void => {
    setIsDialogOpen(false);
    // The address would open the question again.
    if (isAsked && isMounted()) void navigate(getPartnerPath(partner.id), { replace: true });
  };
  const deactivation = useUpdatePartnerMutation((saved) => {
    closeDialog();
    toast.showDeactivated(saved);
  });
  const activation = useUpdatePartnerMutation(toast.showReactivated);

  // The body holds the status and the version of the partner the page shows, which needs no cell:
  // with any other field the server asks for the Update cell too. When someone saved the partner
  // since, nothing changes (409), the words say so, and the partner is read again.
  const send = (mutation: typeof activation, status: TPartnerEditableStatus): void => {
    mutation.mutate(
      { id: partner.id, input: { status, expectedUpdatedAt: partner.updatedAt } },
      {
        // Merged meanwhile, or not there: the page reads the partner again, to show what it is now.
        onError: (error) => {
          if (hasErrorCode(error, EApiErrorCode.PartnerMerged, EApiErrorCode.NotFound)) {
            void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(partner.id) });
          }
        },
      },
    );
  };

  const describeError = (
    error: Error | null,
    command: TPartnerCommand,
  ): IPartnerConfirmDialogError | null =>
    error && {
      title: t('detail.statusFailed'),
      text: getPartnerErrorText(error, command, t, tCommon),
    };

  const action: TPartnerDetailAction =
    partner.status === EPartnerStatus.Inactive
      ? {
          id: 'status',
          label: t('detail.activate'),
          buttonFrom: 'tablet',
          // A second click would only send the same change again.
          isDisabled: activation.isPending,
          onSelect: () => {
            send(activation, EPartnerStatus.Active);
          },
        }
      : {
          id: 'status',
          label: t('detail.deactivate'),
          buttonFrom: 'tablet',
          onSelect: () => {
            deactivation.reset();
            // Why an earlier "Dùng lại" failed is old news by then.
            activation.reset();
            setIsDialogOpen(true);
          },
        };
  const isOffered = canChange && partner.status !== EPartnerStatus.Merged;

  return {
    actions: isOffered ? [action] : [],
    isDialogOpen,
    closeDialog,
    deactivate: () => {
      send(deactivation, EPartnerStatus.Inactive);
    },
    isDeactivating: deactivation.isPending,
    deactivateError: describeError(deactivation.error, 'deactivate'),
    isConfirmDisabled: isPartnerOutOfDate(deactivation.error),
    activateError: describeError(activation.error, 'activate'),
  };
};
