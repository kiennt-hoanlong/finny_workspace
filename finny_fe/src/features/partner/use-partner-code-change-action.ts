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
 * the button would open it; a merged partner gets the `refusal` of UC 4.10 3e instead. The page
 * waits while `isSettling`, so that the dialog never opens over something the user has begun.
 */
export const usePartnerCodeChangeAction = (partner: IPartner, isAsked: boolean) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const canSend = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const { data: pendingChange, isFetchedAfterMount } = usePendingPartnerCodeChangeQuery(
    partner.id,
    { isReadAgain: isAsked },
  );
  /** `null` while the address asks for the dialog and it is not known yet whether a request waits. */
  const [isDialogOpen, setIsDialogOpen] = useState<boolean | null>(isAsked ? null : false);
  const { code, mergedInto } = partner;
  const canChange = canSend && !mergedInto;
  // Settled once: a request that someone else sends later does not close what the user fills in.
  if (isDialogOpen === null && (!canChange || isFetchedAfterMount)) {
    setIsDialogOpen(canChange && !pendingChange);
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
    // Back from the request must not land on the address that opens the dialog again.
    void navigate(getPartnerCodeChangePath(change.id), { replace: isAsked });
  };

  return {
    actions: canSend ? [action] : [],
    isSettling: isDialogOpen === null,
    isDialogOpen: isDialogOpen === true,
    closeDialog,
    openSentChange,
    refusal:
      isAsked && mergedInto
        ? t('record.merged.changeCode', { code, kept: mergedInto.code })
        : undefined,
  };
};
