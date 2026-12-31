import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';

import { Button, Callout } from '@mindra-ui';

import { useLogoutMutation } from '../hooks';
import { leaveEndedSession } from '../session-cache';
import { LogoutFailureDialog } from './logout-failure-dialog';
import styles from './session-user-changed-notice.module.css';

/**
 * What a tab still open for a user says once someone else has logged in, in another tab of the
 * browser: the sentence of 6a (FIN-01 UC 4.1) and the two ways out. "Đăng nhập" leaves the session
 * of the other user alone. "Đăng xuất" ends it, whoever it belongs to, and asks nothing first: the
 * page that could hold input not saved is gone.
 */
export const SessionUserChangedNotice = () => {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname, search } = useLocation();
  const { mutate, isPending } = useLogoutMutation();

  const handleLogIn = (): void => {
    const next = `${pathname}${search}`;
    void leaveEndedSession(queryClient, navigate, { next, isRoleChange: false });
  };

  return (
    <div className={styles.notice}>
      <Callout title={t('auth.sessionEnded')} tone="warning" />
      <Button disabled={isPending} onClick={handleLogIn}>
        {t('auth.submit')}
      </Button>
      <Button disabled={isPending} onClick={() => mutate()} variant="outline">
        {t('auth.logout')}
      </Button>
      <LogoutFailureDialog />
    </div>
  );
};
