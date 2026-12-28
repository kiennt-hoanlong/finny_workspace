import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { useFormLeave } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import { isSameEmail } from '../format';
import { useEditUser } from '../use-edit-user';
import { useUserForm } from '../use-user-form';
import { UserFormFields } from './user-form-fields';
import styles from './user.module.css';

import type { IUserDetail } from '@finny/shared';

import type { IUserNotice } from '../types';

interface IEditUserDialogProps {
  user: IUserDetail;
  isOpen: boolean;
  onClose: () => void;
  /** Called with the sentence of FIN-01 Bảng 3.6 once the account is saved. */
  onSaved: (notices: IUserNotice[]) => void;
}

/**
 * Lives only while the dialog is open, and what was typed with it. "Hủy", Esc and another page ask
 * before it is lost (mục 6 dòng 19 g).
 */
const EditUserForm = ({ user, onClose, onSaved }: Omit<IEditUserDialogProps, 'isOpen'>) => {
  const { t } = useTranslation('user');
  const form = useUserForm(user);
  const { save, isSaving, errorText, takenEmail } = useEditUser(user, {
    onSaved,
    onDone: onClose,
  });
  const email = useWatch({ control: form.control, name: 'email' });
  const isPasswordNeeded = !user.isSelf && !isSameEmail(email, user.email);
  // A password left in its box, now hidden, is not something to lose.
  const isDirty = Object.keys(form.formState.dirtyFields).some(
    (field) => field !== 'password' || isPasswordNeeded,
  );
  const leaving = useFormLeave({ isDirty, onClose });
  const isCompanyInactive = useSessionQuery().data?.activeCompany?.isActive === false;

  return (
    <Dialog open onOpenChange={leaving.requestClose}>
      <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(save)}>
        <DialogHeader>
          <DialogTitle>{t('form.editTitle')}</DialogTitle>
          <DialogDescription className={styles.wrapText}>{user.name}</DialogDescription>
        </DialogHeader>
        {errorText ? (
          <Callout className={styles.wrapCallout} title={errorText} tone="destructive" />
        ) : null}
        <UserFormFields
          companies={user.selectableCompanies}
          form={form}
          isEmailLocked={!user.actions.canChangeEmail}
          isEmailOnly={isCompanyInactive}
          passwordFor={isPasswordNeeded ? user.name : undefined}
          takenEmail={takenEmail}
        />
        <DialogFooter className={styles.dialogFooter}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </DialogFooter>
      </form>
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};

/**
 * "Sửa người dùng" (FIN-01 UC 4.4, "edit"; Figma 736:329577, 739:87628), over the account page.
 * The email is read-only for the roles of 3e; a new email on someone else's account asks for
 * the editor's own password in the same dialog.
 */
export const EditUserDialog = ({ isOpen, onClose, ...form }: IEditUserDialogProps) =>
  isOpen ? <EditUserForm onClose={onClose} {...form} /> : null;
