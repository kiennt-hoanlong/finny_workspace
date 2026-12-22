import { useTranslation } from 'react-i18next';

import { ExpenseItemFormDialog } from './expense-item-form-dialog';
import {
  ExpenseItemDeactivateDialog,
  ExpenseItemDeleteDialog,
} from './expense-item-status-dialogs';

import type { IExpenseItemChange } from '../expense-item-view';
import type { TExpenseItemDialog } from '../use-expense-item-actions';

interface IExpenseItemDialogsProps {
  dialog: TExpenseItemDialog;
  onClose: () => void;
  /** The sentence to show and what was done (QT-93 a, b, c). */
  onDone: (notice: string, change: IExpenseItemChange) => void;
}

/** The dialog open over the tree or the page of an item, if any. */
export const ExpenseItemDialogs = ({ dialog, onClose, onDone }: IExpenseItemDialogsProps) => {
  const { t } = useTranslation('expenseItem');
  if (dialog === null) return null;
  if (dialog.kind === 'add' || dialog.kind === 'edit' || dialog.kind === 'addDocument') {
    const item = dialog.kind === 'add' ? null : dialog.item;
    return (
      <ExpenseItemFormDialog
        hasNewDocument={dialog.kind === 'addDocument'}
        item={item}
        onClose={onClose}
        onSaved={(saved) =>
          onDone(t(item ? 'notice.saved' : 'notice.added', { code: saved.code }), {
            kind: 'saved',
            item: saved,
          })
        }
      />
    );
  }
  const { item } = dialog;
  if (dialog.kind === 'deactivate') {
    return (
      <ExpenseItemDeactivateDialog
        item={item}
        onClose={onClose}
        onDone={(saved) =>
          onDone(t('notice.deactivated', { code: saved.code }), { kind: 'status', item: saved })
        }
      />
    );
  }
  return (
    <ExpenseItemDeleteDialog
      item={item}
      onClose={onClose}
      onDone={() => onDone(t('notice.deleted', { code: item.code }), { kind: 'deleted', item })}
    />
  );
};
