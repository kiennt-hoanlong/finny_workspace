import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { hasErrorCode, useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { getUserSaveErrorTextKey, toCreateUserInput } from '../format';
import { useCreateUserMutation } from '../hooks';
import { useUserForm } from '../use-user-form';
import { UserCreatedDialog } from './user-created-dialog';
import { UserFormFields } from './user-form-fields';
import styles from './user.module.css';

import type { ICreatedUser } from '@finny/shared';

import type { TUserFormInput } from '../schemas';

interface ICreateUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ICreateUserFormProps {
  onClose: () => void;
  onCreated: (created: ICreatedUser) => void;
}

/**
 * Lives only while the dialog is open, and what was typed with it. "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g).
 */
const CreateUserForm = ({ onClose, onCreated }: ICreateUserFormProps) => {
  const { t } = useTranslation('user');
  const form = useUserForm();
  const leaving = useFormLeave({ isDirty: form.formState.isDirty, onClose });
  const { mutate, isPending, error, variables } = useCreateUserMutation();
  const isEmailTaken = hasErrorCode(error, EApiErrorCode.EmailTaken);
  const company = useSessionQuery().data?.activeCompany?.name;

  const handleSave = (input: TUserFormInput): void =>
    mutate(toCreateUserInput(input), {
      onSuccess: (created) => {
        leaving.release();
        onCreated(created);
      },
    });

  return (
    <Dialog open onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
        <DialogHeader>
          <DialogTitle>{t('form.createTitle')}</DialogTitle>
          <DialogDescription>{t('form.createDescription')}</DialogDescription>
        </DialogHeader>
        {error && !isEmailTaken ? (
          <Callout
            className={styles.wrapCallout}
            title={t(getUserSaveErrorTextKey(error), { company })}
            tone="destructive"
          />
        ) : null}
        <UserFormFields
          form={form}
          takenEmail={isEmailTaken && variables ? variables.email : null}
        />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isPending} type="submit">
            {isPending ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/** The form, then what the save did. Mounted while the dialog is open, so each opening starts over. */
const CreateUserSteps = ({ onClose }: Pick<ICreateUserDialogProps, 'onClose'>) => {
  const [created, setCreated] = useState<ICreatedUser | null>(null);
  return created ? (
    <UserCreatedDialog created={created} onClose={onClose} />
  ) : (
    <CreateUserForm onClose={onClose} onCreated={setCreated} />
  );
};

/**
 * "Thêm người dùng" (FIN-01 UC 4.4, "add"; Figma 736:328448), over the user list. The default
 * company is shown but not chosen yet (QT-08). A save is answered by the result of step 5.
 */
export const CreateUserDialog = ({ isOpen, onClose }: ICreateUserDialogProps) =>
  isOpen ? <CreateUserSteps onClose={onClose} /> : null;
