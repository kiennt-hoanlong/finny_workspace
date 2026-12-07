import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants } from '@mindra-ui';

import styles from './state.module.css';

export const NotFoundState = () => {
  const { t } = useTranslation('common');
  return (
    <div className={styles.state}>
      <h2 className={styles.title}>{t('notFound.title')}</h2>
      <Link className={buttonVariants({ variant: 'outline' })} to="/">
        {t('notFound.back')}
      </Link>
    </div>
  );
};
