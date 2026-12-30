import { useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveWorkbook } from '@/lib';

import { buildErrorWorkbook } from './error-workbook';
import { useErrorRowsMutation } from './hooks';

import type { TWorkbookFailure } from '@/lib';

import type { TErrorFileSource } from './types';

/**
 * "Tải tệp lỗi": reads the rows left out, then makes the workbook in the browser. Each download is
 * a line of the audit log, so one goes at a time; `errorText` stays until the next one starts.
 */
export const useErrorFileDownload = () => {
  const { t } = useTranslation('entryImport');
  const { t: tCommon } = useTranslation('common');
  const { mutateAsync: readRows } = useErrorRowsMutation();
  const [isDownloading, setIsDownloading] = useState(false);
  const [failure, setFailure] = useState<TWorkbookFailure | null>(null);
  // A second click lands before the button is disabled: it must not save a second file.
  const isBusy = useRef(false);

  const download = async (source: TErrorFileSource): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsDownloading(true);
    setFailure(null);
    try {
      const file = await readRows(source);
      const fileName = t('errorFile.name', { fileName: file.fileName });
      await saveWorkbook(buildErrorWorkbook(file, t), fileName).catch(() => {
        setFailure({ step: 'write' });
      });
    } catch (error) {
      setFailure({ step: 'read', error });
    } finally {
      isBusy.current = false;
      setIsDownloading(false);
    }
  };

  const getErrorText = (): string | null => {
    if (!failure) return null;
    return failure.step === 'write'
      ? t('skipped.downloadFailed')
      : tCommon(getErrorTextKey(failure.error));
  };

  return { download, isDownloading, errorText: getErrorText() };
};
