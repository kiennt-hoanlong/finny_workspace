import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants } from '@mindra-ui';

import styles from './state.module.css';

interface IForbiddenStateProps {
  /** Why, when the page can say more than the common words. */
  title?: string;
}

/** For a signed-in user who opens a page their role may not see. */
export const ForbiddenState = ({ title }: IForbiddenStateProps) => {
  const { t } = useTranslation('common');
  return (
    <div className={styles.state} role="alert">
      <h2 className={styles.title}>{title ?? t('forbidden.title')}</h2>
      <Link className={buttonVariants({ variant: 'outline' })} to="/">
        {t('forbidden.back')}
      </Link>
    </div>
  );
};
