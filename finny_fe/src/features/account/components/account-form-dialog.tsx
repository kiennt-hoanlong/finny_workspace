import { useState } from 'react';

import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { usePermission } from '@/features/access';
import { ConfirmPasswordDialog, useSessionQuery } from '@/features/auth';
import { hasErrorCode } from '@/lib';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import {
  composeCreateInput,
  getChildFormDefaults,
  isUnlockingAccount,
  toAccountFormValues,
} from '../account-view';
import { useCreateAccountMutation } from '../hooks';
import { useAccountEditSave } from '../use-account-edit-save';
import { useAccountErrorText } from '../use-account-error-text';
import { useAccountCreateForm, useAccountEditForm } from '../use-account-form';
import { AccountFormFields } from './account-form-fields';
import { AccountRaiseDialog } from './account-raise-dialog';
import { AccountRegulationDialog } from './account-regulation-dialog';
import styles from './account.module.css';

import type { IAccountView } from '@finny/shared';

import type { TAccountCreateFormInput } from '../schemas';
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
  const isCodeTaken = hasErrorCode(error, EApiErrorCode.AccountCodeTaken);

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(onSave)}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
      </DialogHeader>
      <AccountFormFields
        canChangePolicy={canChangePolicy}
        codeRefusal={isCodeTaken ? errorText(error) : null}
        companyName={companyName}
        form={form}
        isEdit={isEdit}
        parent={parent}
      />
      {error && !isCodeTaken ? <Callout title={errorText(error)} tone="destructive" /> : null}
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
  const navigate = useNavigate();
  const form = useAccountCreateForm(getChildFormDefaults(parent));
  const { mutate, isPending, error } = useCreateAccountMutation();
  const [sent, setSent] = useState<TAccountCreateFormInput | null>(null);
  // 4e: nothing is saved until one of the two buttons sends it again.
  const isRegulationMissing = hasErrorCode(error, EApiErrorCode.AccountRegulationMissing);
  /** `answer` is the 4e button chosen; none on the first "Lưu". */
  const send = (
    values: TAccountCreateFormInput,
    answer: 'saveAnyway' | 'declare' | null,
    then?: () => void,
  ) => {
    setSent(values);
    mutate(
      {
        ...composeCreateInput(values, parent),
        ...(answer && { acknowledgeMissingRegulation: true }),
        ...(answer === 'declare' && { isDeclaringRegulation: true }),
      },
      {
        onSuccess: (added) => {
          onAdded(added);
          then?.();
        },
      },
    );
  };
  const resend = (answer: 'saveAnyway' | 'declare', then?: () => void): void => {
    if (sent) send(sent, answer, then);
  };

  return (
    <>
      <AccountForm
        error={isRegulationMissing ? null : error}
        form={form}
        isEdit={false}
        isPending={isPending}
        onClose={onClose}
        onSave={(values) => send(values, null)}
        parent={parent}
        title={t('dialog.addTitle', { code: parent.code })}
      />
      <AccountRegulationDialog
        isOpen={isRegulationMissing}
        isPending={isPending}
        onSaveAnyway={() => resend('saveAnyway')}
        onDeclare={() =>
          resend('declare', () => {
            void navigate(APP_PATHS.accountingPolicies);
          })
        }
      />
    </>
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
  const save = useAccountEditSave(account, onSaved);

  return (
    <>
      <AccountForm
        isEdit
        error={save.error}
        form={form}
        isPending={save.isPending}
        onClose={onClose}
        parent={parent}
        title={t('dialog.editTitle', { code: account.code })}
        onSave={(values) => {
          // Luồng sửa 3a: checked before the password is asked for.
          if (isUnlockingAccount(account, values) && !values.unlockRegulationId) {
            form.setError('unlockRegulationId', {
              message: 'error.ACCOUNT_UNLOCK_REGULATION_REQUIRED',
            });
            return;
          }
          void save.submit(values);
        }}
      />
      <AccountRaiseDialog
        code={account.code}
        onClose={save.cancelRaise}
        onConfirm={save.confirmRaise}
        raise={save.raise}
      />
      <ConfirmPasswordDialog
        {...save.passwordDialog}
        description={t(`password.${save.passwordReason}`)}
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
