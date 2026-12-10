import { useTranslation } from 'react-i18next';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { formatReviewDate, joinReviewNotes } from '../format';
import { AccessReviewUser } from './access-review-user';
import styles from './access-review.module.css';
import { AccountStatusBadge } from './account-status-badge';

import type { IAccessReviewRow } from '@finny/shared';

export interface IAccessReviewRowsProps {
  rows: IAccessReviewRow[];
  className?: string;
}

/**
 * The review (UC 4.12, step 1; Figma 736:300616). A tablet keeps the user, the role and the
 * notes (Figma 736:300851).
 */
export const AccessReviewTable = ({ rows, className }: IAccessReviewRowsProps) => {
  const { t } = useTranslation('accessReview');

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
        {rows.map((row) => (
          <GridRow key={row.key}>
            <GridCell type={row.userId === null ? 'text' : 'link'}>
              <AccessReviewUser row={row} />
            </GridCell>
            <GridCell className={styles.wideOnly} type="status">
              {row.accountStatus ? <AccountStatusBadge status={row.accountStatus} /> : null}
            </GridCell>
            <GridCell className={styles.wideOnly}>{row.companyName}</GridCell>
            <GridCell>{row.roleName}</GridCell>
            <GridCell>
              {joinReviewNotes(row.notes.map((note) => t(`review.note.${note}`)))}
            </GridCell>
            <GridCell className={styles.wideOnly}>{row.assignedByName}</GridCell>
            <GridCell className={styles.wideOnly}>{formatReviewDate(row.assignedAt)}</GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
