import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { Callout } from '@mindra-ui';

import { ProfileCard } from './profile-card';
import styles from './profile.module.css';

import type { IProfilePersonalData } from '@finny/shared';

/** One line of the card: a label and its value, as Figma 736:369342 draws them. */
const Pair = ({ label, value }: { label: string; value: string | null }) => (
  <div className={styles.pair}>
    <span className={styles.pairLabel}>{label}</span>
    <span>{value ?? ''}</span>
  </div>
);

/**
 * "Tại Hoàn Long" (FIN-01 UC 4.2, Figma 736:369342): the user's own payroll account and personal
 * numbers at each company, masked, without "Hiện" (QT-21 j, QT-44.2 e); a request of theirs that
 * waits shows as the record page draws it.
 */
export const ProfilePersonalData = ({ personalData }: { personalData: IProfilePersonalData[] }) => {
  const { t } = useTranslation('profile');
  return (
    <>
      {personalData.map((data) => (
        <ProfileCard key={data.companyId} title={t('personal.at', { company: data.companyName })}>
          <div className={styles.pairs}>
            <h3 className="mindra-text-sm-semibold">{t('personal.payrollTitle')}</h3>
            {data.payrollAccount ? (
              <>
                <Pair label={t('personal.bank')} value={data.payrollAccount.bank.name} />
                <Pair label={t('personal.accountNo')} value={data.payrollAccount.accountNo} />
                <Pair label={t('personal.holder')} value={data.payrollAccount.holder} />
              </>
            ) : (
              <p className={styles.empty}>{t('personal.noPayroll')}</p>
            )}
            {data.pendingRequest ? (
              <Callout title={t('personal.pending')} tone="info">
                {t('personal.pendingSince', {
                  time: formatVnDateTime(new Date(data.pendingRequest.submittedAt)),
                })}
              </Callout>
            ) : null}
            <p className={styles.empty}>{t('personal.payrollNote')}</p>
            <h3 className="mindra-text-sm-semibold">{t('personal.title')}</h3>
            <Pair label={t('personal.citizenId')} value={data.citizenId} />
            <Pair label={t('personal.personalTaxCode')} value={data.personalTaxCode} />
            <Pair label={t('personal.socialInsuranceNo')} value={data.socialInsuranceNo} />
            <p className={styles.empty}>{t('personal.correctionNote')}</p>
          </div>
        </ProfileCard>
      ))}
    </>
  );
};
