import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { useWritePermission } from '@/features/access';

import { getPartnerCodeChangePath, getPartnerPath } from './config';
import { usePendingPartnerCodeChangeQuery } from './use-partner-code-changes';

import type { IPartner, IPartnerCodeChange } from '@finny/shared';

import type { TPartnerDetailAction } from './types';

/**
 * "Đổi mã" on the partner page (design 4.10, step 1): the actions of the title row it adds, and
 * the send dialog it opens. Only a user who holds the Update cell of FIN-03 at an active working
 * company sends a request (UC 4.10, QT-19), so `actions` is empty for anyone else. The action is
 * locked while a request waits for approval (UC 4.10 3c); `PartnerPendingCodeChangeNotice` says
 * why. A request just sent opens on its own page.
 *
 * `isAsked`: the address of the page is the one of "Đổi mã". The dialog opens by itself wherever
 * the button would open it; a merged partner gets the `refusal` of UC 4.10 3e instead.
 */
export const usePartnerCodeChangeAction = (partner: IPartner, isAsked: boolean) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canSend = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const { data: pendingChange, isPending } = usePendingPartnerCodeChangeQuery(partner.id);
  /** `null` while the address asks for the dialog and it is not known yet whether a request waits. */
  const [isDialogOpen, setIsDialogOpen] = useState<boolean | null>(isAsked ? null : false);
  const { code, mergedInto } = partner;
  // Settled once: a request that someone else sends later does not close what the user fills in.
  if (isDialogOpen === null && !isPending) {
    setIsDialogOpen(canSend && !pendingChange && !mergedInto);
  }

  const action: TPartnerDetailAction = {
    id: 'change-code',
    label: t('detail.changeCode'),
    buttonFrom: 'desktop',
    isDisabled: Boolean(pendingChange),
    onSelect: () => {
      setIsDialogOpen(true);
    },
  };

  const closeDialog = (): void => {
    setIsDialogOpen(false);
    // The address would open the dialog again.
    if (isAsked) void navigate(getPartnerPath(partner.id), { replace: true });
  };

  const openSentChange = (change: IPartnerCodeChange): void => {
    void navigate(getPartnerCodeChangePath(change.id));
  };

  return {
    actions: canSend ? [action] : [],
    isDialogOpen: isDialogOpen === true,
    closeDialog,
    openSentChange,
    refusal:
      isAsked && mergedInto
        ? t('record.merged.changeCode', { code, kept: mergedInto.code })
        : undefined,
  };
};
