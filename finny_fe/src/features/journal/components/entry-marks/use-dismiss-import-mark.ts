import { useTranslation } from 'react-i18next';

import { getNoSaveErrorText, getWriteErrorText, hasErrorCode } from '@/lib';
import { useToast } from '@mindra-ui';

import { OUTDATED_ENTRY_CODES } from '../../entry-change-text';
import { useDismissImportMarkMutation } from '../../hooks';

import type { TJournalEntryImportMark } from '@finny/shared';

/**
 * "Đã kiểm, bỏ dấu" (UC 4.17): the mark goes once the entry is read again, with a toast. What was
 * refused is told in one too, as the line of the mark may be gone.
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

  const describe = (error: Error): string =>
    hasErrorCode(error, ...OUTDATED_ENTRY_CODES)
      ? t('error.doneBySomeoneElse')
      : getNoSaveErrorText(error, t, (other) => getWriteErrorText(other, t));

  return {
    dismiss: (): void =>
      mutate(id, { onError: (error) => showToast(describe(error), 'destructive') }),
    isPending,
  };
};
