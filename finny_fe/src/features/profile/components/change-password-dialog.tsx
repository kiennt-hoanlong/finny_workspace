import { useEffect } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { ChangePasswordFields, useChangePasswordForm } from '@/features/auth';
import { useFormLeave, useHoldEscape } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FieldGroup,
} from '@mindra-ui';

import styles from './profile.module.css';

interface IChangePasswordDialogProps {
  onClose: () => void;
  /** Something is typed in it, or no more. */
  onTypedChange?: (isTyped: boolean) => void;
}

/**
 * "Đổi mật khẩu" over the profile (FIN-01 UC 4.2, the change-password flow; Figma 739:82245).
 * "Hủy" and Esc ask first once something is typed (NFR 19 g), as `LeaveGuard` does on Back. Nobody
 * is asked after the change, which ends the session.
 */
export const ChangePasswordDialog = ({ onClose, onTypedChange }: IChangePasswordDialogProps) => {
  const { t } = useTranslation('common');
  const form = useChangePasswordForm();
  const leaving = useFormLeave({ isDirty: form.isDirty, onClose });
  const { isDirty } = form;
  useEffect(() => {
    onTypedChange?.(isDirty);
    return () => onTypedChange?.(false);
  }, [isDirty, onTypedChange]);
  // The answer decides: a password on its way may be changed whatever is done here.
  useHoldEscape(form.isPending);

  return (
    <>
      <Dialog open className={styles.passwordDialog} onOpenChange={leaving.requestClose}>
        <form noValidate onSubmit={form.handleSubmit}>
          <DialogHeader className={styles.passwordHeader}>
            <DialogTitle>{t('auth.changePassword.title')}</DialogTitle>
            <DialogDescription>{t('auth.changePassword.description')}</DialogDescription>
          </DialogHeader>
          <FieldGroup className={styles.passwordFields}>
            <ChangePasswordFields form={form} />
          </FieldGroup>
          <DialogFooter className={styles.passwordFooter}>
            <Button disabled={form.isPending} onClick={leaving.requestClose} variant="outline">
              {t('auth.changePassword.cancel')}
            </Button>
            <Button disabled={form.isPending} type="submit">
              {form.isPending
                ? t('auth.changePassword.submitting')
                : t('auth.changePassword.submit')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
