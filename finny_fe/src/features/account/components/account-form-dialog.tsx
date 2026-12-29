import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { APP_PATHS } from '@/constants';
import { LeaveFormQuestion } from '@/features/approval';
import { ConfirmPasswordDialog, useSessionQuery } from '@/features/auth';
import { hasErrorCode, useFocusAfterSend, useFormLeave } from '@/lib';
import { Button, Callout, Dialog, DialogFooter, DialogHeader, DialogTitle } from '@mindra-ui';

import { getChildFormDefaults } from '../account-view';
import { useAccountCreateSave } from '../use-account-create-save';
import { useAccountEditSave } from '../use-account-edit-save';
import { useAccountErrorText } from '../use-account-error-text';
import { useAccountCreateForm, useAccountEditForm } from '../use-account-form';
import { useAccountPolicyRight } from '../use-account-policy-right';
import { AccountFormFields } from './account-form-fields';
import { AccountParentEntriesDialog } from './account-parent-entries-dialog';
import { AccountRaiseDialog } from './account-raise-dialog';
import { AccountRegulationDialog } from './account-regulation-dialog';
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
  const canChangePolicy = useAccountPolicyRight(form.watch('scope'));
  const isCodeTaken = hasErrorCode(error, EApiErrorCode.AccountCodeTaken);
  // The form refused the last "Lưu" itself: what the backend said before is no longer about it.
  const [isRefusedHere, setIsRefusedHere] = useState(false);
  const handleSubmit = form.handleSubmit(
    (values) => {
      setIsRefusedHere(false);
      onSave(values);
    },
    () => setIsRefusedHere(true),
  );
  useFocusAfterSend(isPending);

  return (
    <form noValidate className={styles.dialogForm} onSubmit={handleSubmit}>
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
      {error && !isCodeTaken && !isRefusedHere ? (
        <Callout title={errorText(error)} tone="destructive" />
      ) : null}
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
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const save = useAccountCreateSave(parent, onAdded);

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <AccountForm
        error={save.error}
        form={form}
        isEdit={false}
        isPending={save.isPending}
        onClose={leaving.requestClose}
        onSave={save.submit}
        parent={parent}
        title={t('dialog.addTitle', { code: parent.code })}
      />
      <AccountParentEntriesDialog
        childCode={save.entriesQuestion}
        onClose={save.refuseEntries}
        onConfirm={save.acceptEntries}
        parentCode={parent.code}
      />
      <AccountRegulationDialog
        isOpen={save.isRegulationMissing}
        isPending={save.isPending}
        onSaveAnyway={save.saveAnyway}
        onDeclare={() =>
          save.declareRegulation(() => {
            leaving.release();
            void navigate(APP_PATHS.accountingPolicies);
          })
        }
      />
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** "Thêm tài khoản con" (UC 4.2 thêm mới), filled from the parent. */
export const AddAccountDialog = ({
  isOpen,
  ...props
}: IAddAccountFormProps & { isOpen: boolean }) => (isOpen ? <AddAccountForm {...props} /> : null);

interface IEditAccountFormProps {
  account: IAccountView;
  parent: IAccountView | undefined;
  onClose: () => void;
  onSaved: (account: IAccountView) => void;
}

const EditAccountForm = ({ account, parent, onClose, onSaved }: IEditAccountFormProps) => {
  const { t } = useTranslation('account');
  const form = useAccountEditForm(account);
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const save = useAccountEditSave(account, onSaved);

  return (
    <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
      <AccountForm
        isEdit
        error={save.error}
        form={form}
        isPending={save.isPending}
        onClose={leaving.requestClose}
        parent={parent}
        title={t('dialog.editTitle', { code: account.code })}
        onSave={(values) => {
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
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** "Sửa" (UC 4.2 luồng sửa). */
export const EditAccountDialog = ({
  isOpen,
  ...props
}: IEditAccountFormProps & { isOpen: boolean }) => (isOpen ? <EditAccountForm {...props} /> : null);
