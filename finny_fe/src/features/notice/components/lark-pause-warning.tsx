import { useTranslation } from 'react-i18next';

import { AlertTriangleIcon, cn, formatVnNumber } from '@mindra-ui';

import { formatNoticeMoment } from '../format';
import { useLarkPauseWarningQuery } from '../hooks';
import styles from './notice.module.css';

/**
 * The warning on the home page of an administrator while Finny has paused every send through Lark
 * (FIN-04 "Tạm dừng gửi khi Lark lỗi chung"): since when, why, how many notices wait, and what to
 * do. The server names it to administrators alone, and drops it once sending works again.
 */
export const LarkPauseWarning = () => {
  const { t } = useTranslation('notice');
  const { data: pause } = useLarkPauseWarningQuery();
  if (!pause) return null;

  return (
    <p className={cn(styles.warning, 'mindra-text-sm-regular')} role="status">
      <AlertTriangleIcon aria-hidden="true" className={styles.warningIcon} />
      <strong className="mindra-text-sm-semibold">
        {t('pause.title', {
          since: formatNoticeMoment(pause.since),
          reason: t(`pause.reason.${pause.reason}`),
          count: formatVnNumber(pause.waitingCount, 0),
        })}
      </strong>
      <span className={styles.warningAction}>{t(`pause.action.${pause.reason}`)}</span>
    </p>
  );
};
