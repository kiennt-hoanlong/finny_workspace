import { useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';

import { useExpenseItemStatusMutation } from './hooks';
import { useExpenseItemErrorText } from './use-expense-item-error-text';

import type { IExpenseItem } from '@finny/shared';

import type {
  IExpenseItemChange,
  IExpenseItemPermissions,
  TExpenseItemAction,
} from './expense-item-view';

/** The dialog open over the tree or the page of an item. */
export type TExpenseItemDialog =
  | { kind: 'add' }
  | { kind: 'edit' | 'addDocument' | 'deactivate' | 'delete'; item: IExpenseItem }
  | null;

interface IExpenseItemActionsOptions {
  /** The sentence to show and what was done, for the row to select (QT-93 a, b, c). */
  onDone: (notice: string, change: IExpenseItemChange) => void;
  /** Why "Kích hoạt" or "Dùng lại" was refused; `null` when a new try starts. */
  onRefused: (text: string | null) => void;
}

const { Fin02 } = EAuditModule;

/**
 * The actions of the tree and of the page of an item. "Kích hoạt" and "Dùng lại" ask nothing
 * (issue #42) and give their refusal to the page; the others open their dialog.
 */
export const useExpenseItemActions = ({ onDone, onRefused }: IExpenseItemActionsOptions) => {
  const { t } = useTranslation('expenseItem');
  const errorText = useExpenseItemErrorText();
  const [dialog, setDialog] = useState<TExpenseItemDialog>(null);
  const permissions: IExpenseItemPermissions = {
    canCreate: useWritePermission(Fin02, EPermissionAction.Create),
    canUpdate: useWritePermission(Fin02, EPermissionAction.Update),
    canDelete: useWritePermission(Fin02, EPermissionAction.Delete),
    canExport: useWritePermission(Fin02, EPermissionAction.Export),
  };
  const status = useExpenseItemStatusMutation(() => undefined);

  const finish = (notice: string, change: IExpenseItemChange): void => {
    setDialog(null);
    onDone(notice, change);
  };

  const run = (action: TExpenseItemAction, item: IExpenseItem): void => {
    onRefused(null);
    if (action === 'activate' || action === 'reactivate') {
      const key = action === 'activate' ? 'notice.activated' : 'notice.reactivated';
      status.mutate(
        { id: item.id, action },
        {
          onSuccess: (saved) =>
            finish(t(key, { code: saved.code }), { kind: 'status', item: saved }),
          onError: (error) => onRefused(errorText(error)),
        },
      );
      return;
    }
    setDialog({ kind: action, item });
  };

  return {
    dialog,
    permissions,
    isPending: status.isPending,
    openAdd: () => setDialog({ kind: 'add' }),
    openAddDocument: (item: IExpenseItem) => setDialog({ kind: 'addDocument', item }),
    close: () => setDialog(null),
    finish,
    run,
  };
};
