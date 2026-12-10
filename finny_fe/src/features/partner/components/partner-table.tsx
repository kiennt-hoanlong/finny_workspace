import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getPartnerPath } from '../config';
import { formatPartnerRoles } from '../format';
import { PartnerSearchMatches } from './partner-search-matches';
import { PartnerStatusBadge } from './partner-status-badge';
import styles from './partner-table.module.css';

import type { IPartnerListItem } from '@finny/shared';

interface IPartnerTableProps {
  partners: IPartnerListItem[];
  className?: string;
}

/**
 * Rows of design 4.1 (Figma 191:858; tablet 191:1034 leaves out the role and phone columns).
 * The "Nguồn tạo" column waits for the API to carry it (P0-T05.6). Under the name, why the
 * search found the partner, if by something the row does not show (bước 3, 3b, 3c).
 */
export const PartnerTable = ({ partners, className }: IPartnerTableProps) => {
  const { t } = useTranslation('partner');

  return (
    <DataGrid className={cn(styles.grid, className)}>
      <GridHead>
        <GridRow>
          <GridHeaderCell className={styles.code}>{t('list.column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
          <GridHeaderCell className={styles.taxCode}>{t('list.column.taxCode')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('list.column.role')}</GridHeaderCell>
          <GridHeaderCell className={styles.wideOnly}>{t('list.column.phone')}</GridHeaderCell>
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
            <GridCell className={styles.wideOnly}>{partner.phone}</GridCell>
            <GridCell type="status">
              <PartnerStatusBadge status={partner.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
