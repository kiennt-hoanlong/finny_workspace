import { ECompanyRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useRoleNames } from '@/lib';
import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfileCashSource, IProfileRole } from '@finny/shared';

interface IProfileRolesProps {
  roles: IProfileRole[];
  /** FIN-02 QT-80: the cash sources in use the owner keeps, under the roles. */
  custodianOf?: IProfileCashSource[];
  /** The default title and empty text speak to the owner of the profile. */
  title?: string;
  emptyText?: string;
}

/** "Vai trò tại từng pháp nhân" (FIN-01 UC 4.2, step 1): one row per role held at a company. */
export const ProfileRoles = ({ roles, custodianOf = [], title, emptyText }: IProfileRolesProps) => {
  const { t } = useTranslation('profile');
  const { nameOf } = useRoleNames();
  const sources = custodianOf.map(({ label }) => label).join(', ');

  return (
    <ProfileCard title={title ?? t('roles.title')}>
      {roles.length === 0 ? (
        <p className={styles.empty}>{emptyText ?? t('roles.empty')}</p>
      ) : (
        <div className={styles.tableScroll}>
          <DataGrid>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('roles.company')}</GridHeaderCell>
                <GridHeaderCell>{t('roles.role')}</GridHeaderCell>
                <GridHeaderCell>{t('roles.note')}</GridHeaderCell>
              </GridRow>
            </GridHead>
            <GridBody>
              {roles.map(({ companyId, companyName, role, roleName }) => (
                <GridRow key={`${companyId}-${role}`}>
                  <GridCell>{companyName}</GridCell>
                  <GridCell>{nameOf(role, roleName)}</GridCell>
                  <GridCell>
                    {role === ECompanyRole.ReportViewer ? t('roles.reportViewerNote') : null}
                  </GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        </div>
      )}
      {custodianOf.length > 0 ? (
        <p className={styles.custodianOf}>{t('roles.custodianOf', { sources })}</p>
      ) : null}
    </ProfileCard>
  );
};
