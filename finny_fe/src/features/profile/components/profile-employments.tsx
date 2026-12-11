import { useTranslation } from 'react-i18next';

import {
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfileEmployment } from '@finny/shared';

/**
 * "Hồ sơ nhân viên" (FIN-01 UC 4.2, step 1): one row per company the user has a record at. The
 * resignation date gets a column only once a record has one.
 */
export const ProfileEmployments = ({ employments }: { employments: IProfileEmployment[] }) => {
  const { t } = useTranslation('profile');
  const hasResignation = employments.some(({ resignationDate }) => resignationDate !== null);

  return (
    <ProfileCard title={t('employments.title')}>
      {employments.length === 0 ? (
        <p className={styles.empty}>{t('employments.empty')}</p>
      ) : (
        <div className={styles.tableScroll}>
          <DataGrid>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('employments.company')}</GridHeaderCell>
                <GridHeaderCell>{t('employments.department')}</GridHeaderCell>
                <GridHeaderCell>{t('employments.jobTitle')}</GridHeaderCell>
                <GridHeaderCell>{t('employments.headOf')}</GridHeaderCell>
                {hasResignation ? (
                  <GridHeaderCell>{t('employments.resignationDate')}</GridHeaderCell>
                ) : null}
              </GridRow>
            </GridHead>
            <GridBody>
              {employments.map((employment) => (
                <GridRow key={employment.companyId}>
                  <GridCell>{employment.companyName}</GridCell>
                  <GridCell>{employment.departmentName}</GridCell>
                  <GridCell>{employment.jobTitle}</GridCell>
                  <GridCell>{employment.headOf.join(', ')}</GridCell>
                  {hasResignation ? (
                    <GridCell>{formatIsoAsVnDate(employment.resignationDate ?? '')}</GridCell>
                  ) : null}
                </GridRow>
              ))}
            </GridBody>
          </DataGrid>
        </div>
      )}
    </ProfileCard>
  );
};
