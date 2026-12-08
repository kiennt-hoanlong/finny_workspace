import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageTitle } from '@/components/common';
import { buttonVariants } from '@mindra-ui';

import styles from './pages.module.css';

export const HomePage = () => {
  const { t } = useTranslation('common');

  return (
    <section className={styles.section}>
      <PageTitle />
      <h1 className={styles.hero}>{t('home.title')}</h1>
      <p>{t('home.description')}</p>
      <Link className={buttonVariants({ className: styles.fit })} to="/products">
        {t('home.cta')}
      </Link>
    </section>
  );
};
