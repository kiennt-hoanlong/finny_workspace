import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob } from '@/lib';

import { PAYROLL_TEMPLATE_FILE_NAME } from './format';
import { useDownloadPayrollTemplateMutation } from './hooks';

/**
 * "Tải mẫu tệp" (UC 4.16 bước 2): saves the Excel template of Bảng 4.16a. One download at a time;
 * a failure is told next to the link.
 */
export const usePayrollTemplateDownload = () => {
  const { t } = useTranslation('common');
  const mutation = useDownloadPayrollTemplateMutation();

  const download = (): void => {
    mutation.mutate(undefined, {
      onSuccess: (blob) => saveBlob(blob, PAYROLL_TEMPLATE_FILE_NAME),
    });
  };

  return {
    download,
    isDownloading: mutation.isPending,
    errorText: mutation.isError ? t(getErrorTextKey(mutation.error)) : null,
  };
};
