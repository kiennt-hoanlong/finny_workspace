import { useTranslation } from 'react-i18next';

import { useUnsavedChanges } from '@/lib';
import { Button, Callout, FieldGroup } from '@mindra-ui';

import { useChangePasswordForm } from '../use-change-password-form';
import { useLogoutQuestion } from '../use-logout-question';
import { ChangePasswordFields } from './change-password-fields';
import { LogoutFailureDialog } from './logout-failure-dialog';
import { UnsavedChangesDialog } from './unsaved-changes-dialog';

/**
 * The change of a temporary password (FIN-01 UC 4.2, 1a; Figma 736:345715), the only thing its
 * user can do but log out, which leaves the temporary password as it is.
 */
export const ChangePasswordForm = () => {
  const { t } = useTranslation('common');
  const form = useChangePasswordForm();
  useUnsavedChanges(form.isDirty);
  const logout = useLogoutQuestion();

  return (
    <>
      <form noValidate onSubmit={form.handleSubmit}>
        <FieldGroup>
          <Callout title={t('auth.changePassword.temporaryNotice')} tone="warning" />
          <ChangePasswordFields form={form} />
          <Button disabled={form.isPending} size="lg" type="submit">
            {form.isPending ? t('auth.changePassword.submitting') : t('auth.changePassword.submit')}
          </Button>
          <Button
            disabled={form.isPending || logout.isPending}
            onClick={logout.logOut}
            size="lg"
            variant="ghost"
          >
            {t('auth.logout')}
          </Button>
        </FieldGroup>
      </form>
      <UnsavedChangesDialog {...logout.dialog} />
      <LogoutFailureDialog />
    </>
  );
};
