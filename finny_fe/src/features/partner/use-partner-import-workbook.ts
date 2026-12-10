import { useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getErrorTextKey } from '@/lib';

import {
  buildPartnerImportErrorFile,
  buildPartnerImportTemplate,
  getPartnerImportErrorFileName,
  savePartnerImportWorkbook,
  toPartnerImportErrorFileRows,
} from './import-workbook';

import type { IPartnerImport, IPartnerImportRow } from '@finny/shared';

import type { TWorkbookSheet } from './import-workbook';

/** Why the last file was not saved: the API did not give its rows, or the file was not written. */
type TWorkbookFailure = { step: 'read'; error: unknown } | { step: 'write' };

/**
 * Files the import page builds in the browser: the template ("Tải tệp mẫu") and the rows an
 * import did not write ("Tải tệp lỗi"). One file at a time; `errorText` stays until the next
 * download starts.
 */
export const usePartnerImportWorkbook = () => {
  const { t } = useTranslation('partner');
  const [isSaving, setIsSaving] = useState(false);
  const [failure, setFailure] = useState<TWorkbookFailure | null>(null);
  // A second click lands before the button is disabled: it must not save a second file.
  const isBusy = useRef(false);

  const save = async (build: () => Promise<TWorkbookSheet[]>, fileName: string) => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsSaving(true);
    setFailure(null);
    try {
      const sheets = await build();
      await savePartnerImportWorkbook(sheets, fileName).catch(() => {
        setFailure({ step: 'write' });
      });
    } catch (error) {
      // Only reading the rows of the error file asks the API; what it said is shown.
      setFailure({ step: 'read', error });
    } finally {
      isBusy.current = false;
      setIsSaving(false);
    }
  };

  const downloadTemplate = async () =>
    save(async () => Promise.resolve(buildPartnerImportTemplate(t)), t('import.templateFileName'));

  /** `loadRows` reads the rows of the error file, which only the API has. */
  const downloadErrors = async (
    run: IPartnerImport,
    loadRows: (id: string) => Promise<IPartnerImportRow[]>,
  ) =>
    save(
      async () => {
        const rows = await loadRows(run.id);
        return buildPartnerImportErrorFile(toPartnerImportErrorFileRows(rows, t), t);
      },
      getPartnerImportErrorFileName(run, t),
    );

  const getErrorText = (): string => {
    if (!failure) return '';
    if (failure.step === 'write') return t('import.fileFailed');
    return t(getErrorTextKey(failure.error), { ns: 'common' });
  };

  return { downloadTemplate, downloadErrors, isSaving, errorText: getErrorText() };
};
