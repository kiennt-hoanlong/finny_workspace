import { EPartnerSort } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatPartnerRoles } from '../format';
import { PartnerSearchMatches } from './partner-search-matches';
import { PartnerSortHeader } from './partner-sort-header';
import { PartnerStatusBadge } from './partner-status-badge';
import styles from './partner-table.module.css';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';

interface IPartnerTableProps {
  partners: IPartnerListItem[];
  /** The list of the merged partners: each with the partner kept, not its own phone (4a). */
  isMergedList: boolean;
  className?: string;
}

/** The partner a merged one lives on in, by its code and name. */
const KeptPartnerLink = ({ partner }: { partner: ICodedRef }) => {
  const name = `${partner.code} ${partner.name}`;

  return (
    <Link title={name} to={getPartnerPath(partner.id)}>
      {name}
    </Link>
  );
};

/**
 * Rows of design 4.1 (Figma 738:9643, the merged partners 738:10220; tablet 191:1034 leaves out the
 * role, phone and source columns). Under the name, why the search found the partner, if by something
 * the row does not show (bước 3, 3b, 3c).
 */
export const PartnerTable = ({ partners, isMergedList, className }: IPartnerTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <PartnerSortHeader className={styles.code} column={EPartnerSort.Code} />
          <PartnerSortHeader column={EPartnerSort.Name} />
          <GridHeaderCell className={styles.taxCode}>{t('list.column.taxCode')}</GridHeaderCell>
          <GridHeaderCell className={cn(styles.role, styles.wideOnly)}>
            {t('list.column.role')}
          </GridHeaderCell>
          {isMergedList ? null : (
            <GridHeaderCell className={cn(styles.phone, styles.wideOnly)}>
              {t('list.column.phone')}
            </GridHeaderCell>
          )}
          <GridHeaderCell className={cn(styles.source, styles.wideOnly)}>
            {t('list.column.source')}
          </GridHeaderCell>
          {isMergedList ? <GridHeaderCell>{t('list.column.mergedInto')}</GridHeaderCell> : null}
          <GridHeaderCell className={styles.status}>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {partners.map((partner) => (
          <GridRow key={partner.id}>
            <GridCell type="link">
              <Link to={getPartnerPath(partner.id)}>{partner.code}</Link>
            </GridCell>
            <GridCell className={cn(partner.searchMatches.length > 0 && styles.explained)}>
              <span className={styles.name} title={partner.name}>
                {partner.name}
              </span>
              <PartnerSearchMatches matches={partner.searchMatches} />
            </GridCell>
            <GridCell>{partner.taxCode}</GridCell>
            <GridCell className={styles.wideOnly}>{formatPartnerRoles(partner, t)}</GridCell>
            {isMergedList ? null : <GridCell className={styles.wideOnly}>{partner.phone}</GridCell>}
            <GridCell className={styles.wideOnly}>{t(`source.${partner.source}`)}</GridCell>
            {isMergedList ? (
              <GridCell type="link">
                {partner.mergedInto ? <KeptPartnerLink partner={partner.mergedInto} /> : null}
              </GridCell>
            ) : null}
            <GridCell type="status">
              <PartnerStatusBadge status={partner.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
