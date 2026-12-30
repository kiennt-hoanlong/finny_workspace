import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob } from '@/lib';

import { ENTRY_IMPORT_TEMPLATE_FILE_NAME } from './format';
import { useDownloadEntryTemplateMutation } from './hooks';

/**
 * "Tải mẫu tệp" (UC 4.17 bước 2): saves the Excel template. One download at a time; a failure is
 * told next to the link.
 */
export const useEntryTemplateDownload = () => {
  const { t } = useTranslation('common');
  const mutation = useDownloadEntryTemplateMutation();

  const download = (): void => {
    mutation.mutate(undefined, {
      onSuccess: (blob) => saveBlob(blob, ENTRY_IMPORT_TEMPLATE_FILE_NAME),
    });
  };

  return {
    download,
    isDownloading: mutation.isPending,
    errorText: mutation.isError ? t(getErrorTextKey(mutation.error)) : null,
  };
};
