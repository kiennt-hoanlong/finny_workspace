import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
import { useToast } from '@mindra-ui';

import { SELECTED_SAMPLE_ENTRY_PARAM } from './config';
import { useReactivateSampleEntryMutation, useSampleEntryPageParams } from './hooks';
import { getSampleEntryDeleteRefusal, getStatusFilterAfter } from './sample-entry-view';
import { useSampleEntryErrorText } from './use-sample-entry-error-text';

import type { ISampleEntry } from '@finny/shared';

import type { TSampleEntryAction } from './sample-entry-view';

export type TSampleEntryDialog =
  { kind: 'add' } | { kind: 'detail' | 'edit' | 'deactivate' | 'delete'; entry: ISampleEntry };

/**
 * The presses of the list and what each write leaves (QT-93 a to c): the dialog closes, the sentence
 * shows in the corner for 5 seconds, the row is selected and the status filter follows it, or the
 * row above once it is deleted. "Dùng lại" asks nothing; Xóa 2a, 2b refuse without a request.
 */
export const useSampleEntryActions = () => {
  const { t } = useTranslation('sampleEntry');
  const { showToast } = useToast();
  const errorText = useSampleEntryErrorText();
  const [params, setParams] = useSampleEntryPageParams();
  const opened = useOpenDialog<TSampleEntryDialog>();

  const show = (entry: ISampleEntry, selectedId: string | null): void => {
    void setParams({
      status: getStatusFilterAfter(params.status, entry.status),
      page: null,
      [SELECTED_SAMPLE_ENTRY_PARAM]: selectedId,
    });
  };
  const finish = (key: string, entry: ISampleEntry, selectedId: string | null): void => {
    showToast(t(key, { code: entry.code }));
    if (opened.finish()) show(entry, selectedId);
  };
  const reactivate = useReactivateSampleEntryMutation((saved) => {
    showToast(t('notice.reactivated', { code: saved.code }));
    if (opened.isClear()) show(saved, saved.id);
  });

  const handleAction = (action: TSampleEntryAction, entry: ISampleEntry): void => {
    if (action === 'reactivate') {
      opened.close();
      reactivate.mutate(entry.id, {
        onError: (error) => showToast(errorText(error), 'destructive'),
      });
      return;
    }
    const refusal = action === 'delete' ? getSampleEntryDeleteRefusal(entry) : null;
    if (refusal) {
      opened.close();
      showToast(
        t('dialog.deleteBlockedTitle', { code: entry.code }),
        'destructive',
        t(`error.${refusal}`),
      );
      return;
    }
    opened.open({ kind: action, entry });
  };

  return {
    dialog: opened.dialog,
    open: opened.open,
    close: opened.close,
    handleAction,
    finish,
    isBusy: reactivate.isPending,
  };
};

export type TSampleEntryActions = ReturnType<typeof useSampleEntryActions>;
