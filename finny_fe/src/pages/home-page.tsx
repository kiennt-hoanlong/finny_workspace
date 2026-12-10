import { useTranslation } from 'react-i18next';

import { PageTitle } from '@/components/common';
import { NoPermissionNotice } from '@/features/access';

import styles from './pages.module.css';

export const HomePage = () => {
  const { t } = useTranslation('common');

  return (
    <section className={styles.section}>
      <PageTitle />
      <NoPermissionNotice />
      <h1 className={styles.hero}>{t('home.title')}</h1>
      <p>{t('home.description')}</p>
    </section>
  );
};
