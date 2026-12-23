import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatAttemptTime } from '../format';
import styles from './access-review.module.css';
import { LoginAttemptResultBadge } from './login-attempt-result-badge';
import { useFailureReason } from './use-attempt-labels';

import type { IReviewLoginAttempt } from '@finny/shared';

export interface ILoginAttemptRowsProps {
  attempts: IReviewLoginAttempt[];
  className?: string;
}

/**
 * The attempts tab (UC 4.12; Bảng 3.8; Figma 736:309861), read only (QT-06 d). A tablet leaves
 * out the user and the address (Figma 736:310260).
 */
export const LoginAttemptTable = ({ attempts, className }: ILoginAttemptRowsProps) => {
  const { t } = useTranslation('accessReview');
  const getReason = useFailureReason();

  return (
    <DataGrid className={cn(styles.table, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('attempts.column.attemptedAt')}</GridHeaderCell>
          <GridHeaderCell>{t('attempts.column.email')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('attempts.column.user')}</GridHeaderCell>
          <GridHeaderCell>{t('attempts.column.method')}</GridHeaderCell>
          <GridHeaderCell>{t('attempts.column.result')}</GridHeaderCell>
          <GridHeaderCell>{t('attempts.column.failureReason')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('attempts.column.ip')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {attempts.map((attempt) => (
          <GridRow key={attempt.id}>
            <GridCell>{formatAttemptTime(attempt.attemptedAt)}</GridCell>
            <GridCell className={styles.wrapText}>{attempt.emailInput}</GridCell>
            <GridCell className={styles.wideOnly}>{attempt.userName}</GridCell>
            <GridCell>{t(`attempts.methodLabel.${attempt.method}`)}</GridCell>
            <GridCell type="status">
              <LoginAttemptResultBadge result={attempt.result} />
            </GridCell>
            <GridCell className={styles.wrapText}>{getReason(attempt)}</GridCell>
            <GridCell className={styles.wideOnly}>{attempt.ip}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
