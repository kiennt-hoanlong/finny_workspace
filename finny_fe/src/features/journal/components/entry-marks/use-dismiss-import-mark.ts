import { useTranslation } from 'react-i18next';

import { getNoSaveErrorText, getWriteErrorText, hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { OUTDATED_ENTRY_CODES } from '../../entry-change-text';
import { useDismissImportMarkMutation } from '../../hooks';
import { useFocusAfterDismissal } from './use-focus-after-dismissal';

import type { TJournalEntryImportMark } from '@finny/shared';

/**
 * "Đã kiểm, bỏ dấu" (UC 4.17): the mark goes once the entry is read again, with a toast. What was
 * refused is told in one too, as the line of the mark may be gone. `buttonRef`: see
 * `useFocusAfterDismissal`.
 */
export const useDismissImportMark = ({
  id,
  rowNo,
  fileName,
}: Pick<TJournalEntryImportMark, 'id' | 'rowNo' | 'fileName'>) => {
  const { t } = useTranslation('common');
  const { t: tImport } = useTranslation('entryImport');
  const { showToast } = useToast();
  const { mutate, isPending } = useDismissImportMarkMutation(() =>
    showToast(
      fileName === null
        ? tImport('entryMarks.dismissed', { rowNo })
        : tImport('entryMarks.dismissedOfFile', { rowNo, fileName }),
    ),
  );

  const { buttonRef, expectDismissal, forgetDismissal } = useFocusAfterDismissal();

  const tellRefusal = (error: Error): void => {
    if (hasErrorCode(error, ...OUTDATED_ENTRY_CODES)) {
      // Someone else took the mark off: it goes as well, once the entry is read again.
      showToast(t('error.doneBySomeoneElse'), 'destructive');
      return;
    }
    forgetDismissal();
    showToast(
      getNoSaveErrorText(error, t, (other) => getWriteErrorText(other, t)),
      'destructive',
    );
  };

  const dismiss = (): void => {
    expectDismissal();
    mutate(id, { onError: tellRefusal });
  };

  return { dismiss, isPending, buttonRef };
};
