import { useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';

import { LeaveFormQuestion } from '@/features/approval';
import { ChangePasswordFields, sessionOptions, useChangePasswordForm } from '@/features/auth';
import { useHoldEscape } from '@/lib';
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

/**
 * "Đổi mật khẩu" over the profile (FIN-01 UC 4.2, the change-password flow; Figma 739:82245).
 * "Hủy", Esc and Back ask first once something is typed (NFR 19 g). Nobody is asked when the
 * session has ended, after the change included: it leaves the cache before the login page opens.
 */
export const ChangePasswordDialog = ({ onClose }: { onClose: () => void }) => {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const form = useChangePasswordForm();
  const [isAskingToClose, setIsAskingToClose] = useState(false);
  // The answer decides: a password on its way may be changed whatever is done here.
  useHoldEscape(form.isPending);
  const blocker = useBlocker(() => {
    const user = queryClient.getQueryData(sessionOptions.queryKey);
    return form.isDirty && Boolean(user);
  });

  const handleClose = (): void => {
    if (form.isDirty) setIsAskingToClose(true);
    else onClose();
  };
  const handleStay = (): void => {
    setIsAskingToClose(false);
    blocker.reset?.();
  };
  const handleLeave = (): void => {
    if (blocker.state === 'blocked') blocker.proceed();
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.passwordDialog} onOpenChange={handleClose}>
        <form noValidate onSubmit={form.handleSubmit}>
          <DialogHeader className={styles.passwordHeader}>
            <DialogTitle>{t('auth.changePassword.title')}</DialogTitle>
            <DialogDescription>{t('auth.changePassword.description')}</DialogDescription>
          </DialogHeader>
          <FieldGroup className={styles.passwordFields}>
            <ChangePasswordFields form={form} />
          </FieldGroup>
          <DialogFooter className={styles.passwordFooter}>
            <Button disabled={form.isPending} onClick={handleClose} variant="outline">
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
      <LeaveFormQuestion
        isOpen={isAskingToClose || blocker.state === 'blocked'}
        onLeave={handleLeave}
        onStay={handleStay}
      />
    </>
  );
};
