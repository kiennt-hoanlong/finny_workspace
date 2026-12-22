import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getDefaultAccountErrorField } from '../default-account-error-text';
import {
  useAccountChoicesQuery,
  useActiveVoucherTypesQuery,
  useCreateDefaultAccountMutation,
  useUpdateDefaultAccountMutation,
} from '../hooks';
import { useDefaultAccountErrorText } from '../use-default-account-error-text';
import { useDefaultAccountForm } from '../use-default-account-form';
import { DefaultAccountFormFields } from './default-account-form-fields';
import styles from './default-account.module.css';

import type { IDefaultAccount, IDefaultAccountInput } from '@finny/shared';

import type { TDefaultAccountErrorField } from '../default-account-error-text';

interface IDefaultAccountFormDialogProps {
  /** The row to edit; `null` adds one. */
  row: IDefaultAccount | null;
  onClose: () => void;
  onSaved: (saved: IDefaultAccount, isNew: boolean) => void;
}

/** QT-02 b: a stopped voucher type the row keeps stays a choice of its own form. */
const useVoucherTypeChoices = (row: IDefaultAccount | null) => {
  const active = useActiveVoucherTypesQuery().data ?? [];
  const kept = row?.voucherType ?? null;
  return kept && !active.some(({ id }) => id === kept.id) ? [...active, kept] : active;
};

/**
 * "Thêm" and "Sửa" (4.12 bước 2 đến 4, bước 6): every field opens, a stopped row stays stopped.
 * A refusal (3a, 3b) stays in the dialog; "Hủy" or Esc after typing asks first (QT-93 i).
 */
export const DefaultAccountFormDialog = ({
  row,
  onClose,
  onSaved,
}: IDefaultAccountFormDialogProps) => {
  const { t } = useTranslation('defaultAccount');
  const errorText = useDefaultAccountErrorText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const form = useDefaultAccountForm(row);
  const voucherTypes = useVoucherTypeChoices(row);
  const accounts = useAccountChoicesQuery().data ?? [];
  const create = useCreateDefaultAccountMutation((saved) => onSaved(saved, true));
  const update = useUpdateDefaultAccountMutation((saved) => onSaved(saved, false));
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const save = row ? update : create;
  // Read during render: react-hook-form only tracks the parts of formState read here.
  const { isDirty } = form.formState;
  const errorField = getDefaultAccountErrorField(save.error);
  const serverErrorOf = (field: TDefaultAccountErrorField): string | null =>
    save.error && errorField === field ? errorText(save.error) : null;

  const handleSave = (input: IDefaultAccountInput): void => {
    if (row) update.mutate({ id: row.id, input });
    else create.mutate(input);
  };
  const handleCancel = (): void => {
    if (isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleCancel}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{row ? t('dialog.editTitle') : t('dialog.addTitle')}</DialogTitle>
            <DialogDescription>{t('dialog.description')}</DialogDescription>
          </DialogHeader>
          <DefaultAccountFormFields
            accounts={accounts}
            companyName={companyName}
            form={form}
            keptAccount={row?.account ?? null}
            serverErrorOf={serverErrorOf}
            voucherTypes={voucherTypes}
          />
          {save.error && errorField === null ? (
            <Callout title={errorText(save.error)} tone="destructive" />
          ) : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};
