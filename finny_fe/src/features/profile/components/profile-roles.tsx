import { ECompanyRole } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfileRole } from '@finny/shared';

interface IProfileRolesProps {
  roles: IProfileRole[];
  /** The default title and empty text speak to the owner of the profile. */
  title?: string;
  emptyText?: string;
}

/** "Vai trò tại từng pháp nhân" (FIN-01 UC 4.2, step 1): one row per role held at a company. */
export const ProfileRoles = ({ roles, title, emptyText }: IProfileRolesProps) => {
  const { t } = useTranslation('profile');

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
                  <GridCell>{roleName}</GridCell>
                  <GridCell>
                    {role === ECompanyRole.ReportViewer ? t('roles.reportViewerNote') : null}
                  </GridCell>
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        </div>
      )}
    </ProfileCard>
  );
};
