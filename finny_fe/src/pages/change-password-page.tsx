import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';

import { AuthScreen } from '@/components/common';
import { ChangePasswordForm, PROFILE_PATH, useLoginNotice, useSessionQuery } from '@/features/auth';

import type { TPasswordChangeState } from '@/features/profile';

const CHANGING_PASSWORD: TPasswordChangeState = { isChangingPassword: true };

/**
 * The change of a temporary password (FIN-01 UC 4.2, 1a; Figma 736:345715). Anyone else changes
 * theirs on the profile: this address opens it there, with the notice of a login that led here.
 */
export const ChangePasswordPage = () => {
  const { t } = useTranslation('common');
  const { data: user } = useSessionQuery();
  const loginNotice = useLoginNotice();

  if (user?.mustChangePassword === false) {
    return <Navigate replace state={{ ...CHANGING_PASSWORD, loginNotice }} to={PROFILE_PATH} />;
  }
  return (
    <AuthScreen subtitle={user?.email} title={t('auth.changePassword.title')}>
      <ChangePasswordForm />
    </AuthScreen>
  );
};
