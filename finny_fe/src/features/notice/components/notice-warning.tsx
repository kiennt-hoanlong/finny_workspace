import { useTranslation } from 'react-i18next';

import { AlertTriangleIcon, cn } from '@mindra-ui';

import { formatNoticeMoment } from '../format';
import { useNoticeFiltersQuery } from '../hooks';
import styles from './notice.module.css';

/**
 * The line fixed above the screen while notices have failed and the word about them to the
 * administrators failed too (FIN-04 UC-02, "Gửi lại"). The server names it only to who may send
 * again, and drops it once none is left.
 */
export const NoticeWarning = () => {
  const { t } = useTranslation('notice');
  const warning = useNoticeFiltersQuery().data?.warning;
  if (!warning) return null;

  return (
    <p className={cn(styles.warning, 'mindra-text-sm-regular')} role="status">
      <AlertTriangleIcon aria-hidden="true" className={styles.warningIcon} />
      <strong className="mindra-text-sm-semibold">
        {t('warning.title', {
          count: warning.count,
          since: formatNoticeMoment(warning.since),
        })}
      </strong>
      <span className={styles.warningAction}>{t('warning.action')}</span>
    </p>
  );
};
