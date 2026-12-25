import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Badge, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { getCompanyPath } from '../config';
import { formatOwnershipRatio } from '../format';
import { CompanyStatusBadge } from './company-status-badge';
import styles from './company.module.css';

import type { ICompanyListItem } from '@finny/shared';

/**
 * The list as Figma 822:11343 draws it. The name opens the company. The ratio stays empty for the
 * root company. "Được kiêm nhiệm" says how many people hold dual roles in a marked company and
 * stays empty otherwise; "Thiếu tệp" beside it marks one without an evidence file (QT-36c a).
 */
export const CompanyTable = ({ companies }: { companies: ICompanyListItem[] }) => {
  const { t } = useTranslation('company');

  return (
    <DataGrid>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('list.column.code')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.name')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.taxCode')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.parent')}</GridHeaderCell>
          <GridHeaderCell type="number">{t('list.column.ownershipRatio')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.dualRole')}</GridHeaderCell>
          <GridHeaderCell>{t('list.column.status')}</GridHeaderCell>
        </GridRow>
      </GridHead>
      <GridBody>
        {companies.map((company) => (
          <GridRow key={company.id}>
            <GridCell>{company.code}</GridCell>
            <GridCell type="link">
              <Link className={styles.nameLink} to={getCompanyPath(company.id)}>
                {company.name}
              </Link>
            </GridCell>
            <GridCell>{company.taxCode}</GridCell>
            <GridCell>{company.parent?.code}</GridCell>
            <GridCell type="number">
              {company.ownershipRatio ? formatOwnershipRatio(company.ownershipRatio) : null}
            </GridCell>
            <GridCell>
              <span className={styles.dualRoleCell}>
                {company.isDualRoleAllowed
                  ? t('list.dualRoleCount', { count: company.dualRoleHolderCount })
                  : null}
                {company.isEvidenceMissing ? (
                  <Badge variant="warning">{t('evidence.missing')}</Badge>
                ) : null}
              </span>
            </GridCell>
            <GridCell type="status">
              <CompanyStatusBadge status={company.status} />
            </GridCell>
          </GridRow>
        ))}
      </GridBody>
    </DataGrid>
  );
};
