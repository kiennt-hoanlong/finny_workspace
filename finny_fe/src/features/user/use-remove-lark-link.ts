import { useState } from 'react';

import { EApiErrorCode, EUserAccountStatus } from '@finny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { removeUserLarkLink } from '@/features/lark-link';
import { hasErrorCode } from '@/lib';

import { userKeys } from './queries';

import type { IUserDetail } from '@finny/shared';

import type { ILarkLinkMessage } from '@/features/lark-link';

import type { IUserNotice } from './types';

/**
 * "Gỡ liên kết Lark" of the account page (FIN-01 UC 4.5, "Luồng gỡ liên kết Lark"). Offered when
 * the server allows it (`canRemoveLarkLink`). It asks no password, as locking does. A link removed
 * is told above the account; one whose phones Lark could not sign out, one someone changed
 * meanwhile and a failed save are told in a box with "Đóng".
 */
export const useRemoveLarkLink = (
  user: IUserDetail,
  showNotices: (notices: IUserNotice[]) => void,
) => {
  const { t } = useTranslation('user');
  const queryClient = useQueryClient();
  const [isAsked, setIsAsked] = useState(false);
  const [message, setMessage] = useState<ILarkLinkMessage | null>(null);
  const { mutate, isPending } = useMutation({
    mutationFn: async (shouldLogoutPhones: boolean) =>
      removeUserLarkLink(user.id, { shouldLogoutPhones }),
  });
  // Someone locked or who resigned gets no message: only the CEO is told.
  const isOwnerTold = user.status !== EUserAccountStatus.Locked && !user.hasResigned;

  return {
    canRemove: user.actions.canRemoveLarkLink,
    isAsked,
    isPending,
    note: t(isOwnerTold ? 'larkLink.note' : 'larkLink.noteInactive'),
    message,
    dismiss: () => setMessage(null),
    ask: () => setIsAsked(true),
    cancel: () => setIsAsked(false),
    confirm: (shouldLogoutPhones: boolean) =>
      mutate(shouldLogoutPhones, {
        onSuccess: ({ hasLoggedOutPhones }) => {
          if (hasLoggedOutPhones !== false) {
            showNotices([{ tone: 'success', text: t('larkLink.done', { name: user.name }) }]);
            return;
          }
          setMessage({
            title: t('larkLink.phonesNotLoggedOut'),
            action: t('larkLink.phonesNotLoggedOutAction'),
          });
        },
        onError: (error) => {
          const isChanged = hasErrorCode(error, EApiErrorCode.LarkLinkChanged);
          setMessage({
            title: t(isChanged ? 'larkLink.changed' : 'larkLink.failed'),
            action: t(isChanged ? 'larkLink.changedAction' : 'larkLink.failedAction'),
          });
        },
        onSettled: () => {
          setIsAsked(false);
          void queryClient.invalidateQueries({ queryKey: userKeys.all });
        },
      }),
  };
};
