import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants } from '@mindra-ui';

import { LOGIN_PATH } from '../config';
import { useSessionQuery } from '../hooks';
import { LogoutButton } from './logout-button';
import styles from './user-menu.module.css';

export const UserMenu = () => {
  const { t } = useTranslation('common');
  const { data: user, isPending } = useSessionQuery();

  if (isPending) return null;
  if (!user) {
    return (
      <Link className={buttonVariants({ size: 'sm', variant: 'outline' })} to={LOGIN_PATH}>
        {t('nav.login')}
      </Link>
    );
  }

  return (
    <div className={styles.menu}>
      <span>{t('auth.signedInAs', { name: user.name })}</span>
      <LogoutButton />
    </div>
  );
};
