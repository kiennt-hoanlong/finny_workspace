import { useRef, useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getVnTodayIso, holdSessionUser, saveWorkbook } from '@/lib';
import { useToast } from '@mindra-ui';

import { buildAccountExportSheets, getAccountExportFileName } from './account-export-workbook';
import { useExportAccountsMutation, useRecordAccountExportMutation } from './hooks';

import type { IAccountListFilter } from '@finny/shared';

/**
 * Why the last export went wrong: the API refused the rows (6a and others), the file failed (6b),
 * or the file was written but the API refused to log it.
 */
export type TAccountExportFailure =
  { step: 'read'; error: unknown } | { step: 'write' } | { step: 'log'; error: unknown };

export interface IAccountExport {
  start: (filter: IAccountListFilter) => void;
  isExporting: boolean;
  failure: TAccountExportFailure | null;
  clearFailure: () => void;
}

/**
 * UC 4.1 bước 6: the API gives the rows under the filters, the browser writes the file, and only
 * then asks the API to log the export (6b leaves no line). One export at a time. The toast says how
 * many accounts (Bảng 3.2 dòng 2).
 */
export const useAccountExport = (): IAccountExport => {
  const { t } = useTranslation('account');
  const { showToast } = useToast();
  const { mutateAsync, reset } = useExportAccountsMutation();
  const record = useRecordAccountExportMutation();
  const [isExporting, setIsExporting] = useState(false);
  const [failure, setFailure] = useState<TAccountExportFailure | null>(null);
  // A second click lands before the button is disabled: it must not ask for a second file.
  const isBusy = useRef(false);

  const run = async (filter: IAccountListFilter): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsExporting(true);
    setFailure(null);
    const isSameUser = holdSessionUser();
    try {
      const data = await mutateAsync(filter);
      const isWritten = await saveWorkbook(
        buildAccountExportSheets(data, t),
        getAccountExportFileName(getVnTodayIso(), t),
      ).then(
        () => true,
        () => false,
      );
      if (!isWritten) {
        setFailure({ step: 'write' });
        return;
      }
      if (!isSameUser()) return;
      await record.mutateAsync(filter).then(
        () => showToast(t('notice.exported', { count: data.rows.length })),
        (error: unknown) => setFailure({ step: 'log', error }),
      );
    } catch (error) {
      setFailure({ step: 'read', error });
    } finally {
      reset();
      record.reset();
      isBusy.current = false;
      setIsExporting(false);
    }
  };

  return {
    start: (filter) => {
      void run(filter);
    },
    isExporting,
    failure,
    clearFailure: () => setFailure(null),
  };
};
