import { useRef, useState } from 'react';

import { EApiErrorCode, PARTNER_EXPORT_MAX_ROWS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getErrorTextKey, getVnTodayIso, hasErrorCode } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { useExportPartnersMutation, usePartnerListParams } from './hooks';
import { buildPartnerExportSheets, getPartnerExportFileName } from './partner-export-workbook';
import { toPartnerListFilter } from './search-params';
import { saveWorkbook } from './workbook';

/** Why the last export gave no file: the API did not give the rows, or the file was not written. */
type TPartnerExportFailure = { step: 'read'; error: unknown } | { step: 'write' };

/** "Xuất ra Excel" of the partner list, shared by the title row's button and the "…" item. */
export interface IPartnerExport {
  /** Asks for the partners under the list's search and filters, then saves the MISA file. */
  start: () => void;
  isExporting: boolean;
  /** Why the last export gave no file; empty again when the next one starts. */
  errorText: string;
}

/**
 * QT-36: the partners the list shows, every page of them, written to an `.xlsx` file in the
 * browser. Each request is a line of the audit log: one export at a time, never sent again.
 */
export const usePartnerExport = (): IPartnerExport => {
  const { t } = useTranslation('partner');
  const [params] = usePartnerListParams();
  const { mutateAsync, reset } = useExportPartnersMutation();
  const [isExporting, setIsExporting] = useState(false);
  const [failure, setFailure] = useState<TPartnerExportFailure | null>(null);
  // A second click lands before the button is disabled: it must not ask for a second file.
  const isBusy = useRef(false);

  const exportList = async (): Promise<void> => {
    if (isBusy.current) return;
    isBusy.current = true;
    setIsExporting(true);
    setFailure(null);
    try {
      const rows = await mutateAsync(toPartnerListFilter(params));
      const sheets = buildPartnerExportSheets(rows, t);
      // The day of the books (Vietnam time), not of the computer's clock.
      await saveWorkbook(sheets, getPartnerExportFileName(getVnTodayIso(), t)).catch(() => {
        setFailure({ step: 'write' });
      });
    } catch (error) {
      setFailure({ step: 'read', error });
    } finally {
      // Up to PARTNER_EXPORT_MAX_ROWS rows: once in the file, they leave the memory too.
      reset();
      isBusy.current = false;
      setIsExporting(false);
    }
  };

  const getErrorText = (): string => {
    if (!failure) return '';
    if (failure.step === 'write') return t('export.fileFailed');
    if (hasErrorCode(failure.error, EApiErrorCode.PartnerExportTooLarge))
      return t('export.tooLarge', { max: formatVnNumber(PARTNER_EXPORT_MAX_ROWS, 0) });
    return t(getErrorTextKey(failure.error), { ns: 'common' });
  };

  return {
    start: () => {
      void exportList();
    },
    isExporting,
    errorText: getErrorText(),
  };
};
