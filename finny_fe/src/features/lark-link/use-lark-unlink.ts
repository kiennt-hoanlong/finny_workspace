import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { usePasswordConfirmation } from '@/features/auth';
import { useToast } from '@mindra-ui';

import { removeOwnLarkLink } from './api';
import { composeLarkLinkMessage, composeUnlinkRefusal } from './format';
import { larkLinkKeys } from './queries';

import type { ILarkUnlinkRequest, ILarkUnlinkResult } from '@finny/shared';

import type { ILarkLinkMessage } from './format';

/**
 * "Gỡ liên kết" of one's own link (FIN-04 UC-03 A5): the question with "Đăng xuất Lark trên điện
 * thoại", then the password, then one sentence. A link removed whose phones Lark could not sign
 * out is told in a box (E12), as is a link someone changed meanwhile (E10) or a failed save (E11).
 */
export const useLarkUnlink = () => {
  const { t } = useTranslation('larkLink');
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [isAsking, setIsAsking] = useState(false);
  const [message, setMessage] = useState<ILarkLinkMessage | null>(null);
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: larkLinkKeys.own() });
  };

  const password = usePasswordConfirmation<ILarkUnlinkRequest, ILarkUnlinkResult>({
    mutationFn: removeOwnLarkLink,
    onSuccess: ({ hasLoggedOutPhones }) => {
      refresh();
      if (hasLoggedOutPhones === false) setMessage(composeLarkLinkMessage('phonesNotLoggedOut', t));
      else showToast(t('done.unlinked'));
    },
    onRefusal: (error) => {
      refresh();
      setMessage(composeUnlinkRefusal(error, t));
      return true;
    },
  });

  return {
    isAsking,
    ask: () => setIsAsking(true),
    cancel: () => setIsAsking(false),
    /** The question was answered "Gỡ liên kết": the password comes next. */
    confirm: (shouldLogoutPhones: boolean) => {
      setIsAsking(false);
      password.ask({ shouldLogoutPhones });
    },
    passwordDialog: password.dialog,
    message,
    dismiss: () => setMessage(null),
  };
};
