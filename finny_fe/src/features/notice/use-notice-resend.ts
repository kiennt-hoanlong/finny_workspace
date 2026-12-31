import { useState } from 'react';

import { ENoticeResendResult } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { composeOutcomeText, composeRefusalText } from './format';
import { useResendNoticeMutation } from './hooks';

import type { INoticeListItem } from '@finny/shared';

import type { IResendResultText } from './format';

/**
 * "Gửi lại" of one failed notice (FIN-04 UC-02, steps 4 to 6): the question, the send, and how it
 * ended. A notice sent is told in the corner of the screen; anything else in a box with "Đóng".
 */
export const useNoticeResend = () => {
  const { t } = useTranslation('notice');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const [asked, setAsked] = useState<INoticeListItem | null>(null);
  const { mutate, isPending, data, error, reset } = useResendNoticeMutation();

  const confirm = (): void => {
    if (!asked) return;
    mutate(asked.id, {
      onSuccess: ({ result }) => {
        if (result === ENoticeResendResult.Sent) showToast(t('resend.done'));
      },
      onSettled: () => setAsked(null),
    });
  };

  let result: IResendResultText | null = null;
  if (error) result = composeRefusalText(error, t, tCommon);
  else if (data) result = composeOutcomeText(data, t);

  return {
    asked,
    ask: setAsked,
    cancel: () => setAsked(null),
    confirm,
    isPending,
    result,
    dismiss: reset,
  };
};
