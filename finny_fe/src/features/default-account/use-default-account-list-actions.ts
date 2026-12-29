import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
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
  const opened = useOpenDialog<IDefaultAccountListDialog>();

  const tell = (key: TNoticeKey, saved: IDefaultAccount): void =>
    showToast(
      t(key, { ...rowNameOf(saved), side: sideOf(saved.side), account: saved.account.code }),
    );
  const finish = (key: TNoticeKey, saved: IDefaultAccount): void => {
    tell(key, saved);
    if (opened.finish()) show(saved);
  };
  const reactivate = useReactivateDefaultAccountMutation((saved) => {
    tell('notice.reactivated', saved);
    if (opened.isClear()) show(saved);
  });

  const handleAction = (action: TDefaultAccountRowAction, row: IDefaultAccount): void => {
    if (action === 'reactivate') {
      // "Dùng lại" asks nothing; a refusal shows in the corner, in red.
      reactivate.mutate(
        { id: row.id, expectedUpdatedAt: row.updatedAt },
        { onError: (error) => showToast(errorText(error), 'destructive') },
      );
      return;
    }
    opened.open({ kind: action === 'edit' ? 'form' : 'deactivate', row });
  };

  return {
    dialog: opened.dialog,
    close: opened.close,
    handleAdd: () => opened.open({ kind: 'form', row: null }),
    handleAction,
    handleSaved: (saved: IDefaultAccount, isNew: boolean) =>
      finish(isNew ? 'notice.added' : 'notice.saved', saved),
    handleDeactivated: (saved: IDefaultAccount) => finish('notice.deactivated', saved),
    isBusy: reactivate.isPending,
  };
};

export type TDefaultAccountListActions = ReturnType<typeof useDefaultAccountListActions>;
