import { useRef } from 'react';

import { EApiErrorCode, LEDGER_LINES_MAX } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useBookPrint } from '@/features/journal-book';
import { saveBlob } from '@/lib';
import { formatVnNumber } from '@mindra-ui';

import {
  exportAccountLedger,
  exportPartyBalances,
  exportTrialBalance,
  printAccountLedger,
  printPartyBalances,
  printTrialBalance,
} from './api';
import { accountLedgerOptions, partyBalancesOptions, trialBalanceOptions } from './queries';

import type { IPartyBalanceQuery, ITrialBalanceQuery } from '@finny/shared';

import type { INamedFile } from '@/lib';

import type { ILedgerExport, TAccountLedgerExportRequest, TAccountLedgerRequest } from './types';

// Each query takes `null` until its filters are complete: nothing is sent, and there is no data.
// Under new filters the table on screen stays, marked `isPlaceholderData`, until the next arrives.

/** "Sổ cái" and "Sổ chi tiết": `null` until there is an account and both ends of the range. */
export const useAccountLedgerQuery = (request: TAccountLedgerRequest | null) =>
  useQuery({
    ...accountLedgerOptions(request),
    placeholderData: request ? keepPreviousData : undefined,
  });

/** "Bảng cân đối số phát sinh": `null` until both periods are chosen. */
export const useTrialBalanceQuery = (query: ITrialBalanceQuery | null) =>
  useQuery({
    ...trialBalanceOptions(query),
    placeholderData: query ? keepPreviousData : undefined,
  });

/** "Số dư theo đối tượng": `null` until there is an account and both periods. */
export const usePartyBalancesQuery = (query: IPartyBalanceQuery | null) =>
  useQuery({
    ...partyBalancesOptions(query),
    placeholderData: query ? keepPreviousData : undefined,
  });

/** One export at a time; the file is saved even if the page was left meanwhile. */
const useLedgerExport = <TFilter>(
  exportFile: (filter: TFilter) => Promise<INamedFile>,
): ILedgerExport<TFilter> => {
  // A second click lands before the button is disabled: it must not ask for a second file.
  const isBusy = useRef(false);
  const { mutate, isPending, error, reset } = useMutation({
    mutationFn: async (filter: TFilter) => {
      try {
        return await exportFile(filter);
      } finally {
        isBusy.current = false;
      }
    },
    onSuccess: ({ blob, fileName }) => saveBlob(blob, fileName),
  });

  const start = (filter: TFilter): void => {
    if (isBusy.current) return;
    isBusy.current = true;
    mutate(filter);
  };

  return { start, isExporting: isPending, error, clearError: reset };
};

/** "Xuất Excel" of the ledger on screen, `q` and the codes of the partners included. */
export const useAccountLedgerExport = (): ILedgerExport<TAccountLedgerExportRequest> =>
  useLedgerExport(exportAccountLedger);

/** "In" of the ledger on screen (UC 4.7 bước 7), `q` and the codes of the partners included. */
export const useAccountLedgerPrint = () => {
  const { t } = useTranslation('ledger');
  const max = formatVnNumber(LEDGER_LINES_MAX, 0);
  return useBookPrint(printAccountLedger, {
    [EApiErrorCode.LedgerRangeTooWide]: t('ledger.tooWideHint', { max }),
  });
};

/** "In" of the trial balance on screen (UC 4.8 bước 7). */
export const useTrialBalancePrint = () => {
  const { t } = useTranslation('journalBook');
  return useBookPrint(printTrialBalance, {
    [EApiErrorCode.BookPrintEmpty]: t('print.journal.empty'),
  });
};

/** "In" of the balances by party on screen (UC 4.8 bước 7). */
export const usePartyBalancesPrint = () => {
  const { t } = useTranslation('journalBook');
  return useBookPrint(printPartyBalances, {
    [EApiErrorCode.BookPrintEmpty]: t('print.journal.empty'),
  });
};

/** "Xuất Excel" of the trial balance on screen. */
export const useTrialBalanceExport = (): ILedgerExport<ITrialBalanceQuery> =>
  useLedgerExport(exportTrialBalance);

/** "Xuất Excel" of the balances by party on screen. */
export const usePartyBalancesExport = (): ILedgerExport<IPartyBalanceQuery> =>
  useLedgerExport(exportPartyBalances);
