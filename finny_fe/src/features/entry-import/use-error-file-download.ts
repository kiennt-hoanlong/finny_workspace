import { useTranslation } from 'react-i18next';

import { getErrorFileName, getErrorTextKey, useWorkbookDownload } from '@/lib';

import { buildErrorWorkbook } from './error-workbook';
import { useErrorRowsMutation } from './hooks';

import type { IWorkbookFile } from '@/lib';

import type { TErrorFileSource } from './types';

/**
 * "Tải tệp lỗi": reads the rows left out, which the API logs each time, then makes the workbook in
 * the browser. `errorText` stays until the next one is asked for.
 */
export const useErrorFileDownload = () => {
  const { t } = useTranslation('entryImport');
  const { t: tCommon } = useTranslation('common');
  const { mutateAsync: readRows } = useErrorRowsMutation();
  const { save, isSaving, failure } = useWorkbookDownload();

  const getErrorText = (): string | null => {
    if (!failure) return null;
    return failure.step === 'write'
      ? t('skipped.downloadFailed')
      : tCommon(getErrorTextKey(failure.error));
  };

  return {
    download: (source: TErrorFileSource): void => {
      void save(async (): Promise<IWorkbookFile> => {
        const file = await readRows(source);
        return { sheets: buildErrorWorkbook(file, t), fileName: getErrorFileName(file.fileName) };
      });
    },
    isDownloading: isSaving,
    errorText: getErrorText(),
  };
};
