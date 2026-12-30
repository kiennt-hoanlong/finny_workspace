import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { formatVnDate } from '@/lib';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getPartnerMergeSuggestionPath } from '../config';
import { formatPartnerLabel, formatPartnerMergeSignals } from '../format';
import { PartnerMergeSuggestionStatusBadge } from './partner-merge-suggestion-status-badge';
import styles from './partner-merge-suggestion-table.module.css';

import type { IPartnerMergeSuggestionSummary } from '@finny/shared';
import type { MouseEvent } from 'react';

interface IPartnerMergeSuggestionTableProps {
  suggestions: IPartnerMergeSuggestionSummary[];
  className?: string;
}

/** The link opens the page itself: the row under it must not open it a second time. */
const keepClickInLink = (event: MouseEvent<HTMLAnchorElement>): void => {
  event.stopPropagation();
};

/**
 * One suggestion. The whole row opens its compare page (plan §1.5); the link of the first cell
 * is the way in for the keyboard, screen readers and a new tab.
 */
const PartnerMergeSuggestionTableRow = ({
  suggestion,
}: {
  suggestion: IPartnerMergeSuggestionSummary;
}) => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();
  const path = getPartnerMergeSuggestionPath(suggestion.id);
  const first = formatPartnerLabel(suggestion.first);
  const second = formatPartnerLabel(suggestion.second);
  const basis = formatPartnerMergeSignals(suggestion, t);
  const origin = t(`merge.origin.${suggestion.origin}`);
  // Nobody: the system scan made it (plan §1.5).
  const createdBy =
    suggestion.createdBy === null ? t('merge.list.createdBySystem') : suggestion.createdBy.name;

  const handleOpen = (): void => {
    void navigate(path);
  };

  return (
    <GridRow className={styles.row} onClick={handleOpen}>
      <GridCell title={first} type="link">
        <Link onClick={keepClickInLink} to={path}>
          {first}
        </Link>
      </GridCell>
      <GridCell title={second}>{second}</GridCell>
      <GridCell title={basis}>{basis}</GridCell>
      <GridCell className={styles.wideOnly} title={origin}>
        {origin}
      </GridCell>
      <GridCell className={styles.wideOnly}>{createdBy}</GridCell>
      <GridCell className={styles.wideOnly}>
        {formatVnDate(new Date(suggestion.createdAt))}
      </GridCell>
      <GridCell type="status">
        <PartnerMergeSuggestionStatusBadge status={suggestion.status} />
      </GridCell>
    </GridRow>
  );
};

/**
 * Rows of design 4.9, step 1 (Figma 738:10617). A tablet keeps the two partners, the basis and
 * the status (plan §1.5).
 */
export const PartnerMergeSuggestionTable = ({
  suggestions,
  className,
}: IPartnerMergeSuggestionTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.first}>{t('merge.firstPartner')}</GridHeaderCell>
          <GridHeaderCell>{t('merge.secondPartner')}</GridHeaderCell>
          <GridHeaderCell className={styles.basis}>{t('merge.list.column.basis')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.origin, styles.wideOnly)}>
            {t('merge.list.column.origin')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.createdBy, styles.wideOnly)}>
            {t('merge.list.column.createdBy')}
          </GridHeaderCell>
          <GridHeaderCell className={cn(styles.createdAt, styles.wideOnly)}>
            {t('merge.list.column.createdAt')}
          </GridHeaderCell>
          <GridHeaderCell className={styles.status}>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {suggestions.map((suggestion) => (
          <PartnerMergeSuggestionTableRow key={suggestion.id} suggestion={suggestion} />
        ))}
      </GridBody>
    </DataGrid>
  );
};
