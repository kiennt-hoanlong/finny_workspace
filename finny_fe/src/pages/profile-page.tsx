import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ErrorState, ListSkeleton, PageTitle } from '@/components/common';
import { CHANGE_PASSWORD_PATH, useSessionQuery } from '@/features/auth';
import { MyProfile } from '@/features/profile';
import { buttonVariants, cn } from '@mindra-ui';

import styles from './profile-page.module.css';

/** Placeholder rows while the profile loads. */
const LOADING_ROWS = 5;

/** FIN-01 UC 4.2 "Hồ sơ của tôi" (Figma 673:109108). Open to every signed-in user (QT-33). */
export const ProfilePage = () => {
  const { t } = useTranslation('profile');
  // Someone who resigned everywhere only looks at the page: no way to a change (QT-43.4 e).
  const mayChangePassword = useSessionQuery().data?.hasResigned !== true;

  return (
    <section className={styles.page}>
      <PageTitle title={t('title')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('title')}</h1>
        {mayChangePassword ? (
          <Link className={buttonVariants({ variant: 'outline' })} to={CHANGE_PASSWORD_PATH}>
            {t('changePassword')}
          </Link>
        ) : null}
      </header>
      <MyProfile
        loading={<ListSkeleton rows={LOADING_ROWS} />}
        renderError={({ onRetry, requestId }) => (
          <ErrorState onRetry={onRetry} requestId={requestId} />
        )}
      />
    </section>
  );
};
