import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn } from '@mindra-ui';

import { PARTNERS_PATH } from '../config';
import styles from './partner-breadcrumb.module.css';

interface IPartnerBreadcrumbProps {
  /** Name of a page under the list, e.g. "Thêm đối tác". The detail page (design 4.3) has none. */
  current?: string;
}

/**
 * Breadcrumb of the pages under the partner list (designs 4.2 and 4.3). The catalog page
 * (FIN-02) does not exist yet, so its crumb is text and the list is the way back.
 */
export const PartnerBreadcrumb = ({ current }: IPartnerBreadcrumbProps) => {
  const { t } = useTranslation('partner');

  return (
    <nav
      aria-label={t('list.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <span className={styles.crumb}>{t('list.catalog')}</span>
      <Link className={cn(styles.crumb, styles.back)} to={PARTNERS_PATH}>
        {t('list.title')}
      </Link>
      {current ? (
        <span aria-current="page" className={styles.crumb}>
          {current}
        </span>
      ) : null}
    </nav>
  );
};
