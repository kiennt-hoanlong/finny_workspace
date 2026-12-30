import { useTranslation } from 'react-i18next';

import { getNoSaveErrorText, getWriteErrorText, hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { OUTDATED_ENTRY_CODES } from '../../entry-change-text';
import { useDismissImportMarkMutation } from '../../hooks';

/**
 * "Đã kiểm, bỏ dấu" (UC 4.17): the mark goes once the entry is read again. What was refused is told
 * in a toast, as the line of the mark may be gone.
 */
export const useDismissImportMark = () => {
  const { t } = useTranslation('common');
  const { showToast } = useToast();
  const { mutate, isPending } = useDismissImportMarkMutation();

  const describe = (error: Error): string =>
    hasErrorCode(error, ...OUTDATED_ENTRY_CODES)
      ? t('error.doneBySomeoneElse')
      : getNoSaveErrorText(error, t, (other) => getWriteErrorText(other, t));

  return {
    dismiss: (markId: string): void =>
      mutate(markId, { onError: (error) => showToast(describe(error), 'destructive') }),
    isPending,
  };
};
