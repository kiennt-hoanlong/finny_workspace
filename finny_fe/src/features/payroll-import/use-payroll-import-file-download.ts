import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob } from '@/lib';

import { useDownloadPayrollImportFileMutation } from './hooks';

import type { IPayrollImport } from '@finny/shared';

/**
 * The file an import was made from, saved under the name it was uploaded with (QT-82 i). Each
 * download is a line of the audit log, so it goes on a click, one at a time; a failure is told
 * next to the file name.
 */
export const usePayrollImportFileDownload = ({
  id,
  fileName,
}: Pick<IPayrollImport, 'id' | 'fileName'>) => {
  const { t } = useTranslation('common');
  const mutation = useDownloadPayrollImportFileMutation();

  const download = (): void => {
    mutation.mutate(id, { onSuccess: (blob) => saveBlob(blob, fileName) });
  };

  return {
    download,
    isDownloading: mutation.isPending,
    errorText: mutation.isError ? t(getErrorTextKey(mutation.error)) : null,
  };
};
