import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  getErrorTextKey,
  getNoSaveErrorText,
  getVnTodayIso,
  hasErrorCode,
  holdSessionUser,
  isConnectionLost,
  saveWorkbook,
} from '@/lib';
import { useToast } from '@mindra-ui';

import { useExportMisaAccountsMutation, useRecordMisaAccountExportMutation } from './hooks';
import {
  buildMisaAccountExportSheets,
  getMisaAccountExportFileName,
} from './misa-account-export-workbook';
import { useMisaAccountErrorText } from './use-misa-account-error-text';

import type { IMisaAccount, IMisaAccountListFilter } from '@finny/shared';

/**
 * "Xuất ra Excel" (bước 5): the API gives the rows under the filter, the browser writes them in the
 * order on screen, and only then has the export logged (4.1 ngoại lệ 6b leaves no line).
 */
export const useMisaAccountExport = (
  sortRows: (rows: readonly IMisaAccount[]) => IMisaAccount[],
) => {
  const { t } = useTranslation('misaAccount');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const errorText = useMisaAccountErrorText();
  const { mutateAsync: readRows } = useExportMisaAccountsMutation();
  const { mutateAsync: record } = useRecordMisaAccountExportMutation();
  const [isExporting, setIsExporting] = useState(false);

  const showFailure = (error: unknown): void =>
    showToast(isConnectionLost(error) ? t('error.exportFailed') : errorText(error), 'destructive');

  /** The file is with the user already: never told as a failed file, nor as nothing to export. */
  const showLogFailure = (error: unknown): void => {
    const isAboutTheFile = hasErrorCode(error, EApiErrorCode.MisaAccountExportEmpty);
    const text = isAboutTheFile
      ? tCommon(getErrorTextKey(error))
      : getNoSaveErrorText(error, tCommon, errorText);
    showToast(text, 'destructive');
  };

  const run = async (filter: IMisaAccountListFilter): Promise<void> => {
    const isSameUser = holdSessionUser();
    const file = await readRows(filter);
    try {
      await saveWorkbook(
        buildMisaAccountExportSheets({ ...file, rows: sortRows(file.rows) }, t),
        getMisaAccountExportFileName(getVnTodayIso(), t),
      );
    } catch {
      showToast(t('error.exportFailed'), 'destructive');
      return;
    }
    if (!isSameUser()) return;
    await record(filter).then(
      () => showToast(t('notice.exported', { count: file.rows.length })),
      showLogFailure,
    );
  };

  const start = (filter: IMisaAccountListFilter): void => {
    setIsExporting(true);
    void run(filter)
      .catch(showFailure)
      .finally(() => setIsExporting(false));
  };

  return { start, isExporting };
};
