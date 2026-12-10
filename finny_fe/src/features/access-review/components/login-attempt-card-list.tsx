import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatAttemptTime } from '../format';
import styles from './access-review.module.css';
import { LoginAttemptResultBadge } from './login-attempt-result-badge';
import { useFailureReason } from './use-attempt-labels';

import type { ILoginAttemptRowsProps } from './login-attempt-table';

/** The attempts on a phone (Figma 736:310568): when and the email, then who, why and where. */
export const LoginAttemptCardList = ({ attempts, className }: ILoginAttemptRowsProps) => {
  const { t } = useTranslation('accessReview');
  const getReason = useFailureReason();

  return (
    <ul className={cn(styles.cards, className)}>
      {attempts.map((attempt) => (
        <li key={attempt.id} className={styles.cardItem}>
          <div className={styles.cardText}>
            <p className={cn(styles.cardTitle, 'mindra-text-sm-medium')}>
              {[formatAttemptTime(attempt.attemptedAt), attempt.emailInput]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <p className={cn(styles.cardSummary, 'mindra-text-xs-regular')}>
              {[attempt.userName, getReason(attempt), t('attempts.ip', { ip: attempt.ip })]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <LoginAttemptResultBadge result={attempt.result} />
        </li>
      ))}
    </ul>
  );
};
