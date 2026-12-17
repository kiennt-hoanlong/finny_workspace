import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { usePermission } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { composeCreateInput, getChildFormDefaults, toAccountFormValues } from '../account-view';
import { useCreateAccountMutation } from '../hooks';
import { useAccountEditSave } from '../use-account-edit-save';
import { useAccountErrorText } from '../use-account-error-text';
import { useAccountCreateForm, useAccountEditForm } from '../use-account-form';
import { AccountFormFields } from './account-form-fields';
import { AccountRaiseDialog } from './account-raise-dialog';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

import type { TAccountFormApi } from '../use-account-form';

interface IAccountFormProps<TOutput> {
  form: TAccountFormApi<TOutput>;
  title: string;
  parent: IAccountView | undefined;
  isEdit: boolean;
  isPending: boolean;
  error: unknown;
  onSave: (values: TOutput) => void;
  onClose: () => void;
}

/** The fields, the refusal of the backend and the buttons of either dialog. */
const AccountForm = <TOutput,>({
  form,
  title,
  parent,
  isEdit,
  isPending,
  error,
  onSave,
  onClose,
}: IAccountFormProps<TOutput>) => {
  const { t } = useTranslation('account');
  const errorText = useAccountErrorText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const canChangePolicy = usePermission(EAuditModule.Fin02, EPermissionAction.ChangePolicy);

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(onSave)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <AccountFormFields
        canChangePolicy={canChangePolicy}
        companyName={companyName}
        form={form}
        isEdit={isEdit}
        parent={parent}
      />
      {error ? <Callout title={errorText(error)} tone="destructive" /> : null}
      <DialogFooter>
        <Button onClick={onClose} type="button" variant="outline">
          {t('action.cancel')}
        </Button>
        <Button disabled={isPending} type="submit">
          {t('action.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

interface IAddAccountFormProps {
  parent: IAccountView;
  onClose: () => void;
  onAdded: (account: IAccountView) => void;
}

/** Lives only while the dialog is open, with what was typed in it. */
const AddAccountForm = ({ parent, onClose, onAdded }: IAddAccountFormProps) => {
  const { t } = useTranslation('account');
  const form = useAccountCreateForm(getChildFormDefaults(parent));
  const { mutate, isPending, error } = useCreateAccountMutation();

  return (
    <AccountForm
      error={error}
      form={form}
      isEdit={false}
      isPending={isPending}
      onClose={onClose}
      onSave={(values) => mutate(composeCreateInput(values, parent), { onSuccess: onAdded })}
      parent={parent}
      title={t('dialog.addTitle', { code: parent.code })}
    />
  );
};

/** "Thêm tài khoản con" (UC 4.2 thêm mới), filled from the parent. */
export const AddAccountDialog = ({
  isOpen,
  ...props
}: IAddAccountFormProps & { isOpen: boolean }) => (
  <Dialog className={styles.dialog} onOpenChange={props.onClose} open={isOpen}>
    {isOpen ? <AddAccountForm {...props} /> : null}
  </Dialog>
);

interface IEditAccountFormProps {
  account: IAccountView;
  parent: IAccountView | undefined;
  onClose: () => void;
  onSaved: (account: IAccountView) => void;
}

const EditAccountForm = ({ account, parent, onClose, onSaved }: IEditAccountFormProps) => {
  const { t } = useTranslation('account');
  const form = useAccountEditForm(toAccountFormValues(account));
  const { submit, raise, confirmRaise, cancelRaise, isPending, error } = useAccountEditSave(
    account,
    onSaved,
  );

  return (
    <>
      <AccountForm
        isEdit
        error={error}
        form={form}
        isPending={isPending}
        onClose={onClose}
        parent={parent}
        title={t('dialog.editTitle', { code: account.code })}
        onSave={(values) => {
          void submit(values);
        }}
      />
      <AccountRaiseDialog
        code={account.code}
        onClose={cancelRaise}
        onConfirm={confirmRaise}
        raise={raise}
      />
    </>
  );
};

/** "Sửa" (UC 4.2 luồng sửa). */
export const EditAccountDialog = ({
  isOpen,
  ...props
}: IEditAccountFormProps & { isOpen: boolean }) => (
  <Dialog className={styles.dialog} onOpenChange={props.onClose} open={isOpen}>
    {isOpen ? <EditAccountForm {...props} /> : null}
  </Dialog>
);
