import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { formatVnDateTime } from '@/lib';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getPartnerCodeChangePath } from '../config';
import { usePointedCodeChange } from '../use-pointed-code-change';
import styles from './partner-code-change-list.module.css';

import type { IPartnerCodeChangeSummary } from '@finny/shared';
import type { MouseEvent } from 'react';

export interface IPartnerCodeChangeListProps {
  changes: IPartnerCodeChangeSummary[];
}

/** The link opens the page itself: the row under it must not open it a second time. */
const keepClickInLink = (event: MouseEvent<HTMLAnchorElement>): void => {
  event.stopPropagation();
};

/**
 * One request. The whole row opens its page; the link of the first cell is the way in for the
 * keyboard, screen readers and a new tab.
 */
const PartnerCodeChangeRow = ({ change }: { change: IPartnerCodeChangeSummary }) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const { isPointedAt, linkRef } = usePointedCodeChange(change.id);
  const path = getPartnerCodeChangePath(change.id);

  const handleOpen = (): void => {
    void navigate(path);
  };

  return (
    <GridRow
      aria-current={isPointedAt ? 'true' : undefined}
      className={cn(styles.row, isPointedAt && styles.pointed)}
      onClick={handleOpen}
    >
      <GridCell type="link">
        <Link ref={linkRef} onClick={keepClickInLink} to={path}>
          {change.oldCode}
        </Link>
      </GridCell>
      <GridCell>{change.newCode}</GridCell>
      <GridCell>{change.submittedBy.name}</GridCell>
      <GridCell>{formatVnDateTime(new Date(change.submittedAt))}</GridCell>
      <GridCell>{t(`codeChange.status.${change.status}`)}</GridCell>
    </GridRow>
  );
};

/** The requests from a tablet up (Figma 739:82822). */
export const PartnerCodeChangeListTable = ({ changes }: IPartnerCodeChangeListProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={styles.grid}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.oldCode}>
            {t('codeChange.request.oldCode')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.newCode}>
            {t('codeChange.request.newCode')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.submitter}>
            {t('codeChange.request.submitter')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.submittedAt}>
            {t('codeChange.list.submittedAt')}
          </GridHeaderCell>
          <GridHeaderCell>{t('field.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {changes.map((change) => (
          <PartnerCodeChangeRow key={change.id} change={change} />
        ))}
      </GridBody>
    </DataGrid>
  );
};
