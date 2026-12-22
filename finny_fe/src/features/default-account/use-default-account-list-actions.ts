import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { useReactivateDefaultAccountMutation, useSelectedDefaultAccount } from './hooks';
import { useDefaultAccountErrorText } from './use-default-account-error-text';
import { useDefaultAccountLabels } from './use-default-account-labels';

import type { IDefaultAccount } from '@finny/shared';

export type TDefaultAccountRowAction = 'edit' | 'deactivate' | 'reactivate';

/** The dialog a press on the list opened; `row` is `null` for "Thêm". */
export interface IDefaultAccountListDialog {
  kind: 'form' | 'deactivate';
  row: IDefaultAccount | null;
}

type TNoticeKey = 'notice.added' | 'notice.saved' | 'notice.deactivated' | 'notice.reactivated';

/**
 * The presses of the list and what each write leaves (QT-93 a): the dialog closes, the sentence of
 * 2.3 dòng 11 shows in the corner, the row is selected and kept in sight under the filters.
 */
export const useDefaultAccountListActions = () => {
  const { t } = useTranslation('defaultAccount');
  const { showToast } = useToast();
  const errorText = useDefaultAccountErrorText();
  const { rowNameOf, sideOf } = useDefaultAccountLabels();
  const { show } = useSelectedDefaultAccount();
  const [dialog, setDialog] = useState<IDefaultAccountListDialog | null>(null);

  const finish = (key: TNoticeKey, saved: IDefaultAccount): void => {
    setDialog(null);
    showToast(
      t(key, { ...rowNameOf(saved), side: sideOf(saved.side), account: saved.account.code }),
    );
    show(saved);
  };
  const reactivate = useReactivateDefaultAccountMutation((saved) =>
    finish('notice.reactivated', saved),
  );

  const handleAction = (action: TDefaultAccountRowAction, row: IDefaultAccount): void => {
    if (action === 'reactivate') {
      // "Dùng lại" asks nothing; a refusal shows in the corner, in red.
      reactivate.mutate(row.id, {
        onError: (error) => showToast(errorText(error), 'destructive'),
      });
      return;
    }
    setDialog({ kind: action === 'edit' ? 'form' : 'deactivate', row });
  };

  return {
    dialog,
    close: () => setDialog(null),
    handleAdd: () => setDialog({ kind: 'form', row: null }),
    handleAction,
    handleSaved: (saved: IDefaultAccount, isNew: boolean) =>
      finish(isNew ? 'notice.added' : 'notice.saved', saved),
    handleDeactivated: (saved: IDefaultAccount) => finish('notice.deactivated', saved),
    isBusy: reactivate.isPending,
  };
};

export type TDefaultAccountListActions = ReturnType<typeof useDefaultAccountListActions>;
