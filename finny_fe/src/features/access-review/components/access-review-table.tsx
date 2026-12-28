import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getUserPath } from '@/features/user';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { composeReviewNotes, formatReviewDate, formatReviewRole, joinReviewNotes } from '../format';
import { AccessReviewUser } from './access-review-user';
import styles from './access-review.module.css';
import { AccountStatusBadge } from './account-status-badge';

import type { IAccessReviewRow } from '@finny/shared';
import type { MouseEvent } from 'react';

export interface IAccessReviewRowsProps {
  rows: IAccessReviewRow[];
  className?: string;
}

/**
 * The review (UC 4.12, step 1; Figma 736:300616). A tablet keeps the user, the role and the
 * notes (Figma 736:300851). A row about a user opens the user page from anywhere on it (step 4);
 * the name stays a link for the keyboard.
 */
export const AccessReviewTable = ({ rows, className }: IAccessReviewRowsProps) => {
  const { t } = useTranslation('accessReview');
  const { t: tCommon } = useTranslation('common');
  const navigate = useNavigate();
  // The name is a link of its own: a click on it must not open the page a second time.
  const openUser = async (
    userId: string,
    event: MouseEvent<HTMLTableRowElement>,
  ): Promise<void> => {
    if (event.target instanceof Element && event.target.closest('a')) return;
    await navigate(getUserPath(userId));
  };

  return (
    <DataGrid className={cn(styles.table, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('review.column.user')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('review.column.accountStatus')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('review.column.company')}</GridHeaderCell>
          <GridHeaderCell>{t('review.column.role')}</GridHeaderCell>
          <GridHeaderCell>{t('review.column.notes')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('review.column.assignedBy')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>
            {t('review.column.assignedAt')}
          </GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {rows.map((row) => {
          const { userId } = row;
          return (
            <GridRow
              key={row.key}
              className={cn(row.userId !== null && styles.clickableRow)}
              onClick={userId === null ? undefined : (event) => openUser(userId, event)}
            >
              <GridCell type={row.userId === null ? 'text' : 'link'}>
                <AccessReviewUser row={row} />
              </GridCell>
              <GridCell className={styles.wideOnly} type="status">
                {row.accountStatus ? <AccountStatusBadge status={row.accountStatus} /> : null}
              </GridCell>
              <GridCell className={styles.wideOnly}>{row.companyName}</GridCell>
              <GridCell>{formatReviewRole(row, tCommon)}</GridCell>
              <GridCell>{joinReviewNotes(composeReviewNotes(row, t))}</GridCell>
              <GridCell className={styles.wideOnly}>{row.assignedByName}</GridCell>
              <GridCell className={styles.wideOnly}>{formatReviewDate(row.assignedAt)}</GridCell>
            </GridRow>
          );
        })}
      </GridBody>
    </DataGrid>
  );
};
