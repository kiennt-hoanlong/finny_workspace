import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getPartnerCodeChangePath } from './config';
import { usePendingPartnerCodeChangeQuery } from './use-partner-code-changes';

import type { IPartnerCodeChange } from '@finny/shared';

import type { TPartnerDetailAction } from './types';

/**
 * "Đổi mã" on the partner page (design 4.10, step 1): the action of the title row, and the send
 * dialog it opens. The action is locked while a request waits for approval (UC 4.10 3c);
 * `PartnerPendingCodeChangeNotice` says why. A request just sent opens on its own page.
 */
export const usePartnerCodeChangeAction = (partnerId: string) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data: pendingChange } = usePendingPartnerCodeChangeQuery(partnerId);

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
  };

  const openSentChange = (change: IPartnerCodeChange): void => {
    void navigate(getPartnerCodeChangePath(change.id));
  };

  return { action, isDialogOpen, closeDialog, openSentChange };
};
