import { useTranslation } from 'react-i18next';

import { MyPayrollAccount, MyPayrollRequests } from '@/features/payroll-request';

import { useRefreshOwnRecords } from '../hooks';
import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfilePersonalData } from '@finny/shared';
import type { ReactNode } from 'react';

/** One line of the card: a label and its value, as Figma 736:369342 draws them. */
const Pair = ({ label, value }: { label: string; value: string | null }) => (
  <div className={styles.pair}>
    <span className={styles.pairLabel}>{label}</span>
    <span>{value ?? ''}</span>
  </div>
);

/**
 * "Tại Hoàn Long" (FIN-01 UC 4.2, Figma 736:369342): one of the user's own records. `children` is
 * its payroll account; under it the personal numbers, masked, without "Hiện" (QT-21 j), which only
 * HR changes (QT-21c).
 */
const RecordCard = ({ data, children }: { data: IProfilePersonalData; children: ReactNode }) => {
  const { t } = useTranslation('profile');
  return (
    <ProfileCard title={t('personal.at', { company: data.companyName })}>
      <div className={styles.record}>
        {children}
        <div className={styles.pairs}>
          <h3 className="mindra-text-sm-semibold">{t('personal.title')}</h3>
          <Pair label={t('personal.citizenId')} value={data.citizenId} />
          <Pair label={t('personal.personalTaxCode')} value={data.personalTaxCode} />
          <Pair label={t('personal.socialInsuranceNo')} value={data.socialInsuranceNo} />
          <p className={styles.hint}>{t('personal.correctionNote')}</p>
        </div>
      </div>
    </ProfileCard>
  );
};

interface IProfilePersonalDataProps {
  personalData: IProfilePersonalData[];
}

/**
 * The user's records with what their owner does there (H1a, H1b, QT-44.2 a): ask to add, change or
 * remove the payroll account, withdraw a request that waits, and see every request of the record.
 */
export const ProfilePersonalData = ({ personalData }: IProfilePersonalDataProps) => {
  const refresh = useRefreshOwnRecords();
  return (
    <>
      {personalData.map((data) => (
        <RecordCard key={data.employeeId} data={data}>
          <MyPayrollAccount block={data} onChanged={refresh} />
          <MyPayrollRequests employeeId={data.employeeId} />
        </RecordCard>
      ))}
    </>
  );
};
