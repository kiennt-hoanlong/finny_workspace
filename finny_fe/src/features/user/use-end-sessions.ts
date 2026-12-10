import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useEndUserSessionsMutation } from '@/features/role';
import { getErrorTextKey } from '@/lib';

import { userKeys } from './queries';

import type { IUserDetail } from '@finny/shared';

import type { IUserNotice } from './types';

/**
 * "Kết thúc tất cả phiên" of the account page (FIN-01 UC 4.12, K1d; Figma 736:311890). Offered
 * when the server allows it (`canEndSessions`: the Update cell, someone else of the working
 * company, an active company) and the account has open sessions.
 */
export const useEndSessions = (
  user: IUserDetail,
  showNotices: (notices: IUserNotice[]) => void,
) => {
  const { t } = useTranslation('role');
  const queryClient = useQueryClient();
  const [isAsked, setIsAsked] = useState(false);
  const { mutate, isPending } = useEndUserSessionsMutation();

  return {
    canEnd: user.actions.canEndSessions && user.openSessionCount > 0,
    isAsked,
    isPending,
    ask: () => setIsAsked(true),
    cancel: () => setIsAsked(false),
    confirm: () =>
      mutate(user.id, {
        onSuccess: (count) =>
          showNotices([{ tone: 'success', text: t('endSessions.done', { count }) }]),
        onError: (error) =>
          showNotices([{ tone: 'destructive', text: t(getErrorTextKey(error), { ns: 'common' }) }]),
        onSettled: () => {
          setIsAsked(false);
          void queryClient.invalidateQueries({ queryKey: userKeys.all });
        },
      }),
  };
};
