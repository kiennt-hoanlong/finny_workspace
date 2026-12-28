import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { composeReviewNotes, formatReviewRole, joinReviewNotes } from '../format';
import { AccessReviewUser } from './access-review-user';
import styles from './access-review.module.css';
import { AccountStatusBadge } from './account-status-badge';

import type { IAccessReviewRowsProps } from './access-review-table';

/**
 * The review on a phone (Figma 736:301024): who and the company over the role and the notes,
 * the account status at the end.
 */
export const AccessReviewCardList = ({ rows, className }: IAccessReviewRowsProps) => {
  const { t } = useTranslation('accessReview');
  const { t: tCommon } = useTranslation('common');

  return (
    <ul className={cn(styles.cards, className)}>
      {rows.map((row) => (
        <li key={row.key} className={styles.cardItem}>
          <div className={styles.cardText}>
            <p className={cn(styles.cardTitle, 'mindra-text-sm-medium')}>
              <AccessReviewUser className={styles.cardLink} row={row} />
              {row.userId === null && row.employeeLabel === null && row.cashSourceLabel === null
                ? null
                : ' · '}
              {row.companyName}
            </p>
            <p className={cn(styles.cardSummary, 'mindra-text-xs-regular')}>
              {joinReviewNotes(
                [formatReviewRole(row, tCommon), ...composeReviewNotes(row, t)].filter(
                  (part): part is string => Boolean(part),
                ),
              )}
            </p>
          </div>
          {row.accountStatus ? <AccountStatusBadge status={row.accountStatus} /> : null}
        </li>
      ))}
    </ul>
  );
};
