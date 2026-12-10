import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { useEndUserSessionsMutation } from '@/features/role';
import { getErrorTextKey } from '@/lib';

import { userKeys } from './queries';

import type { IUserDetail } from '@finny/shared';

import type { IUserNotice } from './types';

/**
 * "Kết thúc tất cả phiên" of the account page (FIN-01 UC 4.12, K1d; Figma 736:311890). Offered
 * with the Update cell when the account has open sessions; not on the own page, whose question
 * (K1c) has no design here yet.
 */
export const useEndSessions = (
  user: IUserDetail,
  showNotices: (notices: IUserNotice[]) => void,
) => {
  const { t } = useTranslation('role');
  const queryClient = useQueryClient();
  const [isAsked, setIsAsked] = useState(false);
  const canUpdate = useWritePermission(EAuditModule.Fin01, EPermissionAction.Update);
  const { mutate, isPending } = useEndUserSessionsMutation();

  return {
    canEnd: canUpdate && !user.isSelf && user.openSessionCount > 0,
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
