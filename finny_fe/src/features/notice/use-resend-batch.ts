import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, getNoSaveErrorText } from '@/lib';
import { useToast } from '@mindra-ui';

import { startResendBatch } from './api';
import { waitForResendBatch } from './api-batch';
import { composeBatchSummary, isBatchClean } from './format';
import { noticeKeys } from './queries';

/**
 * "Gửi lại các dòng đã chọn" (FIN-04 UC-02 A2). The server sends the notices one by one in the
 * background; the screen says so at once, lets the user work on, and tells the result when the
 * last one is done. `onStarted`: the batch was taken, so the rows are no longer marked.
 */
export const useResendBatch = (onStarted: () => void) => {
  const { t } = useTranslation('notice');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const describe = (error: unknown): string =>
    getNoSaveErrorText(error, tCommon, (failure) => tCommon(getErrorTextKey(failure)));
  const refresh = async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: noticeKeys.all });

  const follow = useMutation({
    mutationKey: noticeKeys.resendBatch(),
    mutationFn: waitForResendBatch,
    onSuccess: (batch) => {
      if (!batch.isFinished) return;
      showToast(composeBatchSummary(batch, t), isBatchClean(batch) ? 'success' : 'warning');
    },
    onError: (error) => showToast(describe(error), 'destructive'),
    onSettled: refresh,
  });

  const start = useMutation({
    mutationFn: startResendBatch,
    onSuccess: (batch) => {
      onStarted();
      showToast(t('resend.running', { count: batch.total }), 'info');
      follow.mutate(batch);
    },
    onError: (error) => showToast(describe(error), 'destructive'),
    onSettled: refresh,
  });

  return { start: start.mutate, isStarting: start.isPending };
};
