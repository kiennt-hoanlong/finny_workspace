import { useTranslation } from 'react-i18next';

import { Button, cn } from '@mindra-ui';

import { formatReviewTime } from '../format';
import styles from './access-review.module.css';
import { canEndSession } from './session-table';
import { useSessionLabels } from './use-session-labels';

import type { IReviewSession } from '@finny/shared';

import type { ISessionRowsProps } from './session-table';

/** The sessions on a phone (Figma 736:309758): who and the device, then where and when. */
export const SessionCardList = ({ sessions, onEnd, className }: ISessionRowsProps) => {
  const { t } = useTranslation('accessReview');
  const labels = useSessionLabels();

  const getSummary = (session: IReviewSession): string => {
    const values = {
      company: labels.getCompany(session),
      ip: session.ip,
      startedAt: formatReviewTime(session.startedAt),
      endsBy: formatReviewTime(session.endsBy),
    };
    return session.ip ? t('sessions.summary', values) : t('sessions.summaryWithoutIp', values);
  };

  return (
    <ul className={cn(styles.cards, className)}>
      {sessions.map((session) => (
        <li key={session.id} className={styles.cardItem}>
          <div className={styles.cardText}>
            <p className={cn(styles.cardTitle, 'mindra-text-sm-medium')}>
              {[labels.getUser(session), labels.getDevice(session)].join(' · ')}
            </p>
            <p className={cn(styles.cardSummary, 'mindra-text-xs-regular')}>
              {getSummary(session)}
            </p>
          </div>
          {canEndSession(session) ? (
            <Button
              aria-label={t('sessions.endMenu', { name: session.userName })}
              className={styles.endButton}
              onClick={() => onEnd(session)}
              size="sm"
              variant="outline"
            >
              {t('sessions.end')}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
};
