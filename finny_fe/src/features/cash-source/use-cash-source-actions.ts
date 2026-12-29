import { useState } from 'react';

import { EApprovalRequestKind } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWithdrawApprovalMutation } from '@/features/approval';
import { getNoSaveErrorText, useOpenDialog } from '@/lib';
import { useToast } from '@mindra-ui';

import { findRestartRefusal, getRowAfterRemoval } from './cash-source-view';
import {
  useCheckDeactivationMutation,
  useRefreshCashSources,
  useSelectedCashSource,
} from './hooks';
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
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const errorText = useCashSourceErrorText();
  const refresh = useRefreshCashSources();
  const { select } = useSelectedCashSource();
  const opened = useOpenDialog<TCashSourceDialog>();
  const [withdrawing, setWithdrawing] = useState<ICashSource | null>(null);

  const finish = (key: string, code: string, selectedId: string | null): void => {
    showToast(t(key, { code }));
    if (opened.finish()) select(selectedId);
  };
  const withdraw = useWithdrawApprovalMutation((request) => {
    const source = withdrawing;
    void refresh().then(() => {
      if (!source) return;
      // A creation withdrawn takes the source off the list (QT-59 j, QT-93 b).
      const isGone = request.kind === EApprovalRequestKind.CashSourceCreate;
      const selected = isGone ? getRowAfterRemoval(rows, source.id) : source.id;
      showToast(t(`notice.withdrawn.${request.kind}`, { code: source.code }));
      if (opened.isClear()) select(selected);
    });
  });

  const check = useCheckDeactivationMutation();

  /** Dùng lại 3a, 3b: told at once, nothing opens. The backend checks again when it is sent. */
  const describeRestartRefusal = (source: ICashSource): string | null => {
    const code = findRestartRefusal(source);
    return code === null
      ? null
      : t(`error.${code}`, {
          source: source.code,
          currency: source.currencyCode,
          account: source.account.code,
        });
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
    // Ngừng dùng 3a: only the books know what is left. The backend checks again when it is sent.
    if (action === 'deactivate') {
      check.mutate(source.id, {
        // Another dialog was opened while the books were asked: it stays.
        onSuccess: () => {
          if (opened.isClear()) opened.open({ kind: action, source });
        },
        onError: (error) => showToast(getNoSaveErrorText(error, tCommon, errorText), 'destructive'),
      });
      return;
    }
    const refusal = action === 'reactivate' ? describeRestartRefusal(source) : null;
    if (refusal) {
      showToast(refusal, 'destructive');
      return;
    }
    opened.open({ kind: action === 'changeCustodian' ? 'custodian' : action, source });
  };

  return {
    dialog: opened.dialog,
    open: opened.open,
    close: opened.close,
    finish,
    handleAction,
    isBusy: withdraw.isPending || check.isPending,
  };
};
