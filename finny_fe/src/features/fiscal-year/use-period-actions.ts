import { EPeriodLedgerCheckOutcome } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { usePasswordConfirmation, useSessionQuery } from '@/features/auth';
import { useToast } from '@mindra-ui';

import { checkPeriodLedger, lockPeriod, reopenPeriod } from './api';
import { formatPeriodMention } from './fiscal-year-view';
import { useRefreshFiscalYears } from './hooks';
import { getPeriodErrorText } from './period-error-text';

import type { IAccountingPeriodListItem, IPeriodReopenResult } from '@finny/shared';

import type { TApprovalSend } from '@/features/approval';

import type { TPeriodFailedKey } from './period-error-text';
import type { TFiscalYearNotice } from './schemas';
import type { IReopenPeriodVariables } from './types';

/** The sentence of a refused write on a period, for the user signed in now. */
export const usePeriodErrorText = (failedKey: TPeriodFailedKey) => {
  const { t } = useTranslation('fiscalYear');
  const { t: tCommon } = useTranslation('common');
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  return (error: unknown): string =>
    getPeriodErrorText(error, { t, tCommon, companyName, failedKey });
};

/**
 * "Khóa kỳ" (bước 5, 6). `onLocked` runs once the year and its periods are read again: it lives
 * here, not in `mutate`, whose callbacks are dropped when the dialog is gone.
 */
export const usePeriodLockMutation = (onLocked: (locked: IAccountingPeriodListItem) => void) => {
  const refresh = useRefreshFiscalYears();
  return useMutation({
    mutationFn: lockPeriod,
    onSuccess: async (locked) => {
      await refresh();
      onLocked(locked);
    },
  });
};

/** "Mở lại kỳ" at once, or the request of Mở lại 4a: the backend says which it was. */
/**
 * "Mở lại kỳ" done at once: the password asked again first (FIN-02 mục 2.3 dòng 13), then the
 * reopening. A refusal other than the password closes the password dialog; `onRefusal` sees it.
 */
export const usePeriodReopenWithPassword = (
  onDone: (result: IPeriodReopenResult) => void,
  onRefusal: (error: unknown) => void,
) => {
  const refresh = useRefreshFiscalYears();
  return usePasswordConfirmation<IReopenPeriodVariables, IPeriodReopenResult>({
    mutationFn: reopenPeriod,
    onSuccess: (result) => {
      void refresh().then(() => onDone(result));
    },
    onRefusal: (error) => {
      onRefusal(error);
      return true;
    },
  });
};

/**
 * Mở lại 4a: what the shared send dialog sends for `periodId` with the reason and evidence it
 * holds. The dialog runs the mutation; the caller reads the years again once it is sent.
 */
export const useReopenRequestSend =
  (periodId: string): TApprovalSend<IPeriodReopenResult> =>
  async (input) =>
    reopenPeriod({ id: periodId, input });

/**
 * "Kiểm tra sổ" (bước 3, 4, 4a; issue #37, column "Chưa có FIN-21"): a ledger that matches is a
 * toast; one changed outside Finny stays on the page in red (Figma 1475:269359); a refusal is a
 * red toast. Nothing on the period changes.
 */
export const usePeriodLedgerCheck = (
  onChecked: (periodId: string, mismatch: TFiscalYearNotice | null) => void,
) => {
  const { t } = useTranslation('fiscalYear');
  const { showToast } = useToast();
  const errorText = usePeriodErrorText('ledgerCheck');
  return useMutation({
    mutationFn: checkPeriodLedger,
    onSuccess: ({ period, outcome }, periodId) => {
      const values = { period: formatPeriodMention(period) };
      if (outcome === EPeriodLedgerCheckOutcome.Matched) {
        showToast(t('ledgerCheck.matched', values));
        onChecked(periodId, null);
        return;
      }
      onChecked(periodId, { text: t('ledgerCheck.changed', values), tone: 'destructive' });
    },
    onError: (error) => showToast(errorText(error), 'destructive'),
  });
};
