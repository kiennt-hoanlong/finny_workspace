import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { useFocusAfterSend, useFormLeave, useKeptRead } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getRefusedField, REFUSED_FIELD_ERROR } from '../expense-item-form-refusal';
import { getParentChoices, getSharedAccountChoices } from '../expense-item-view';
import {
  useCreateExpenseItemMutation,
  useExpenseItemListQuery,
  useSharedAccountChoicesQuery,
  useUpdateExpenseItemMutation,
} from '../hooks';
import { useExpenseItemErrorText } from '../use-expense-item-error-text';
import { useExpenseItemForm } from '../use-expense-item-form';
import { ExpenseItemDocumentRows } from './expense-item-document-rows';
import { ExpenseItemFormFields } from './expense-item-form-fields';
import styles from './expense-item.module.css';

import type { IExpenseItem, ISaveExpenseItemInput } from '@finny/shared';

interface IExpenseItemFormDialogProps {
  /** The item to edit; `null` adds one. */
  item: IExpenseItem | null;
  /** "Thêm hồ sơ" of the item's page: opens with an empty document row. */
  hasNewDocument?: boolean;
  onClose: () => void;
  onSaved: (saved: IExpenseItem) => void;
}

/**
 * "Thêm hạng mục" and "Sửa" (4.8 bước 2 đến 6, luồng sửa 1). A refusal of the backend (5b to 5g,
 * 1a, 2c) stays in the dialog, under the box it is about if there is one; "Hủy" or Esc after typing asks first (QT-93 i).
 */
export const ExpenseItemFormDialog = ({
  item,
  hasNewDocument = false,
  onClose,
  onSaved,
}: IExpenseItemFormDialogProps) => {
  const { t } = useTranslation('expenseItem');
  const errorText = useExpenseItemErrorText();
  const items = useKeptRead(useExpenseItemListQuery(), { isKeptWhenRefused: true });
  const keptAccount = item?.suggestedAccount ?? null;
  const accountsRead = useKeptRead(useSharedAccountChoicesQuery(keptAccount), {
    isKeptWhenRefused: true,
  });
  // Until they are read, the one the item has.
  const accounts = accountsRead.data ?? getSharedAccountChoices([], keptAccount);
  const form = useExpenseItemForm(item, accounts, hasNewDocument);
  // Read while rendering: react-hook-form only tracks the state a render has read.
  const { isDirty } = form.formState;
  const leaving = useFormLeave({ isDirty, onClose });
  // Saved: the page of the item goes back to the tree, and nothing is asked before it.
  const handleSaved = (saved: IExpenseItem): void => {
    leaving.release();
    onSaved(saved);
  };
  const create = useCreateExpenseItemMutation(handleSaved);
  const update = useUpdateExpenseItemMutation(handleSaved);
  const save = item ? update : create;
  useFocusAfterSend(save.isPending);

  const hasFormRefusal = save.error !== null && getRefusedField(save.error) === undefined;
  const editDescription = item?.isUsed ? 'dialog.editUsedDescription' : 'dialog.editDescription';

  const showRefusal = (error: unknown): void => {
    const field = getRefusedField(error);
    if (!field) return;
    form.setError(
      field,
      { type: REFUSED_FIELD_ERROR, message: errorText(error) },
      { shouldFocus: true },
    );
  };
  const handleSave = (input: ISaveExpenseItemInput): void => {
    const options = { onError: showRefusal };
    if (item) {
      update.mutate(
        { id: item.id, input: { ...input, expectedUpdatedAt: item.updatedAt } },
        options,
      );
    } else create.mutate(input, options);
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={form.handleSubmit(handleSave, () => save.reset())}
        >
          <DialogHeader>
            <DialogTitle>
              {item ? t('dialog.editTitle', { code: item.code }) : t('dialog.addTitle')}
            </DialogTitle>
            <DialogDescription>
              {t(item ? editDescription : 'dialog.addDescription')}
            </DialogDescription>
          </DialogHeader>
          <div className={styles.dialogBody}>
            <ExpenseItemFormFields
              accounts={accounts}
              form={form}
              item={item}
              parents={getParentChoices(items.data ?? [], item?.id ?? null, item?.parentId ?? null)}
            />
            <ChoiceReadNotice describeError={errorText} reads={[items, accountsRead]} />
            <ExpenseItemDocumentRows form={form} />
          </div>
          {hasFormRefusal ? <Callout title={errorText(save.error)} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
