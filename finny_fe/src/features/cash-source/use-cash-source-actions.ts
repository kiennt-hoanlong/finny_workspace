import { useState } from 'react';

import { EApprovalRequestKind, ECatalogStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWithdrawApprovalMutation } from '@/features/approval';
import { useCurrencyListQuery } from '@/features/currency';
import { useToast } from '@mindra-ui';

import { getRowAfterRemoval } from './cash-source-view';
import { useRefreshCashSources, useSelectedCashSource } from './hooks';
import { useCashSourceErrorText } from './use-cash-source-error-text';

import type { ICashSource } from '@finny/shared';

/** What a press on a row opens; "Rút đề nghị" opens nothing. */
export type TCashSourceDialog =
  | { kind: 'add' }
  | {
      kind: 'edit' | 'custodian' | 'deactivate' | 'reactivate' | 'delete';
      source: ICashSource;
    };

export type TCashSourceRowAction =
  'edit' | 'changeCustodian' | 'deactivate' | 'reactivate' | 'delete' | 'withdraw';

/**
 * The dialogs of the list and what each write leaves (QT-93 a to c): the dialog closes, the
 * sentence of Bảng 3.2 row 15 shows in the corner, the row is selected, or the row above once it
 * left the list.
 */
export const useCashSourceActions = (rows: ICashSource[]) => {
  const { t } = useTranslation('cashSource');
  const { showToast } = useToast();
  const errorText = useCashSourceErrorText();
  const refresh = useRefreshCashSources();
  const currencies = useCurrencyListQuery();
  const { select } = useSelectedCashSource();
  const [dialog, setDialog] = useState<TCashSourceDialog | null>(null);
  const [withdrawing, setWithdrawing] = useState<ICashSource | null>(null);

  const finish = (key: string, code: string, selectedId: string | null): void => {
    setDialog(null);
    showToast(t(key, { code }));
    select(selectedId);
  };
  const withdraw = useWithdrawApprovalMutation((request) => {
    const source = withdrawing;
    void refresh().then(() => {
      if (!source) return;
      // A creation withdrawn takes the source off the list (QT-59 j, QT-93 b).
      const isGone = request.kind === EApprovalRequestKind.CashSourceCreate;
      const selected = isGone ? getRowAfterRemoval(rows, source.id) : source.id;
      finish(`notice.withdrawn.${request.kind}`, source.code, selected);
    });
  });

  /** Issue #19, #25 câu 7: no restart while its currency is out of use; nothing opens. */
  const findRestartRefusal = (source: ICashSource): string | null => {
    const currency = currencies.data?.find(({ code }) => code === source.currencyCode);
    return currency?.status === ECatalogStatus.Inactive
      ? t('error.CASH_SOURCE_REACTIVATE_CURRENCY_INACTIVE', {
          source: source.code,
          currency: source.currencyCode,
        })
      : null;
  };

  const handleAction = (action: TCashSourceRowAction, source: ICashSource): void => {
    if (action === 'withdraw') {
      if (source.withdrawableRequestId === null) return;
      setWithdrawing(source);
      withdraw.mutate(source.withdrawableRequestId, {
        onError: (error) => showToast(errorText(error), 'destructive'),
      });
      return;
    }
    const refusal = action === 'reactivate' ? findRestartRefusal(source) : null;
    if (refusal) {
      showToast(refusal, 'destructive');
      return;
    }
    setDialog({ kind: action === 'changeCustodian' ? 'custodian' : action, source });
  };

  return {
    dialog,
    open: setDialog,
    close: () => setDialog(null),
    finish,
    handleAction,
    isBusy: withdraw.isPending,
  };
};
