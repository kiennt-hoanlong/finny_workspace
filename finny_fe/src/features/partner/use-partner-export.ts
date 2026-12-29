import { useRef, useState } from 'react';

import { EApiErrorCode, PARTNER_EXPORT_MAX_ROWS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  getErrorTextKey,
  getVnTodayIso,
  hasErrorCode,
  isConnectionLost,
  saveWorkbook,
} from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import { getCommonErrorText } from './partner-error-text';
import { buildPartnerExportSheets, getPartnerExportFileName } from './partner-export-workbook';
import { toPartnerListFilter, toPartnerListQuery } from './search-params';
import {
  useExportPartnersMutation,
  usePartnerListParams,
  usePartnersQuery,
} from './use-partner-list';
import { usePartnerToast } from './use-partner-toast';

import type { TWorkbookFailure } from '@/lib';

/** "Xuất ra Excel" of the partner list, shared by the title row's button and the "…" item. */
export interface IPartnerExport {
  /** Asks for the partners under the list's search and filters, then saves the MISA file. */
  start: () => void;
  isExporting: boolean;
  /** The list, once read, holds no partner under its search and filters: nothing to export (6a). */
  isEmpty: boolean;
  /** Why the last export gave no file; empty again when the next one starts. */
  errorText: string;
}

/** `empty`: the last partner of the list left it since the list was read. */
type TPartnerExportFailure = TWorkbookFailure | { step: 'empty' };

/** The common sentences that say no more than that no answer came. */
const NO_ANSWER_KEYS: readonly string[] = ['error.timeout', 'error.unexpected'];

/** 6b: the rows never came, as against an answer that says why there are none. */
const isRowsLost = (error: unknown): boolean =>
  isConnectionLost(error) || NO_ANSWER_KEYS.includes(getErrorTextKey(error));

/**
 * QT-36: the partners the list shows, every page of them, written to an `.xlsx` file in the
 * browser. Each request is a line of the audit log: one export at a time, never sent again.
 */
export const usePartnerExport = (): IPartnerExport => {
  const { t } = useTranslation('partner');
  const [params] = usePartnerListParams();
  // The query of the list itself: read once for both.
  const list = usePartnersQuery(toPartnerListQuery(params));
  const { mutateAsync, reset } = useExportPartnersMutation();
  const { showExported } = usePartnerToast();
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
      if (rows.length === 0) {
        setFailure({ step: 'empty' });
        return;
      }
      const sheets = buildPartnerExportSheets(rows, t);
      // The day of the books (Vietnam time), not of the computer's clock.
      await saveWorkbook(sheets, getPartnerExportFileName(getVnTodayIso(), t)).then(
        () => showExported(rows.length),
        () => setFailure({ step: 'write' }),
      );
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
    if (failure.step === 'empty') return t('export.empty');
    if (failure.step === 'write') return t('export.failed');
    if (hasErrorCode(failure.error, EApiErrorCode.PartnerExportTooLarge))
      return t('export.tooLarge', { max: formatVnNumber(PARTNER_EXPORT_MAX_ROWS, 0) });
    return isRowsLost(failure.error) ? t('export.failed') : getCommonErrorText(failure.error, t);
  };

  return {
    start: () => {
      void exportList();
    },
    isExporting,
    isEmpty: !list.isPlaceholderData && list.data?.meta.total === 0,
    errorText: getErrorText(),
  };
};
