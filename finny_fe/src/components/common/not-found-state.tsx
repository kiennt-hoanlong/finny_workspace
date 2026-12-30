import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { buttonVariants } from '@mindra-ui';

import styles from './state.module.css';

interface INotFoundStateProps {
  /** What is not there, when the page can name it: "Không tìm thấy trang" otherwise. */
  title?: string;
  /** Where to pick another one: the start page otherwise. */
  back?: { label: string; to: string };
}

export const NotFoundState = ({ title, back }: INotFoundStateProps) => {
  const { t } = useTranslation('common');
  return (
    <div className={styles.state}>
      <h2 className={styles.title}>{title ?? t('notFound.title')}</h2>
      <Link className={buttonVariants({ variant: 'outline' })} to={back?.to ?? '/'}>
        {back?.label ?? t('notFound.back')}
      </Link>
    </div>
  );
};
