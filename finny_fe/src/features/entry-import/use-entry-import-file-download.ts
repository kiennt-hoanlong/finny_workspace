import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob } from '@/lib';

import { useDownloadEntryImportFileMutation } from './hooks';

import type { IEntryImport } from '@finny/shared';

/**
 * The file an import was made from, saved under the name it was uploaded with. Each download is a
 * line of the audit log, so it goes on a click, one at a time; a failure is told next to the name.
 */
export const useEntryImportFileDownload = ({
  id,
  fileName,
}: Pick<IEntryImport, 'id' | 'fileName'>) => {
  const { t } = useTranslation('common');
  const mutation = useDownloadEntryImportFileMutation();

  const download = (): void => {
    mutation.mutate(id, { onSuccess: (blob) => saveBlob(blob, fileName) });
  };

  return {
    download,
    isDownloading: mutation.isPending,
    errorText: mutation.isError ? t(getErrorTextKey(mutation.error)) : null,
  };
};
