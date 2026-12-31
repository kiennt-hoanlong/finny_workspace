import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { getStandingRefusal, useFocusAfterSend, useFormLeave, useKeptRead } from '@/lib';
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
  const read = useKeptRead(useActiveVoucherTypesQuery(), { isKeptWhenRefused: true });
  const active = read.data ?? [];
  const kept = row?.voucherType ?? null;
  const choices = kept && !active.some(({ id }) => id === kept.id) ? [...active, kept] : active;
  return { read, choices };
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
  const accounts = useKeptRead(useAccountChoicesQuery(), { isKeptWhenRefused: true });
  const create = useCreateDefaultAccountMutation((saved) => onSaved(saved, true));
  const update = useUpdateDefaultAccountMutation((saved) => onSaved(saved, false));
  const save = row ? update : create;
  // Read during render: react-hook-form only tracks the parts of formState read here.
  const { isDirty } = form.formState;
  const errorField = getDefaultAccountErrorField(save.error);
  const serverErrorOf = (field: TDefaultAccountErrorField): string | null =>
    save.error && errorField === field ? errorText(save.error) : null;
  const refusal = errorField === null ? getStandingRefusal(form.formState, save.error) : null;
  const leaving = useFormLeave({ isDirty, onClose });
  useFocusAfterSend(save.isPending);

  const handleSave = (input: IDefaultAccountInput): void => {
    if (row) {
      update.mutate({ id: row.id, input: { ...input, expectedUpdatedAt: row.updatedAt } });
    } else {
      create.mutate(input);
    }
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>{row ? t('dialog.editTitle') : t('dialog.addTitle')}</DialogTitle>
            <DialogDescription>{t('dialog.description')}</DialogDescription>
          </DialogHeader>
          <DefaultAccountFormFields
            accounts={accounts.data ?? []}
            companyName={companyName}
            form={form}
            keptAccount={row?.account ?? null}
            serverErrorOf={serverErrorOf}
            voucherTypes={voucherTypes.choices}
          />
          <ChoiceReadNotice describeError={errorText} reads={[voucherTypes.read, accounts]} />
          {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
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
