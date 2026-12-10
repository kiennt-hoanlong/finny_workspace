import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatCompanyRef, formatOwnershipRatio } from '../format';
import { CompanySection } from './company-section';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';

/**
 * Card "Thông tin chung" of the company page (Figma 739:96211): the fields of FIN-01 Bảng 4.6 in
 * four columns. An empty field stays empty.
 */
export const CompanyInfoCard = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const ratio = company.ownershipRatio
    ? t('detail.percent', { ratio: formatOwnershipRatio(company.ownershipRatio) })
    : null;
  const items = [
    { label: t('form.code'), value: company.code },
    { label: t('form.shortName'), value: company.shortName },
    { label: t('form.taxCode'), value: company.taxCode },
    { label: t('form.currency'), value: company.currency },
    { label: t('form.address'), value: company.address },
    { label: t('form.parent'), value: company.parent && formatCompanyRef(company.parent) },
    { label: t('detail.ownershipRatio'), value: ratio },
    { label: t('form.regime'), value: t(`regime.${company.accountingRegime}`) },
    { label: t('form.chiefAccountant'), value: company.chiefAccountant?.name },
    { label: t('form.legalRepresentative'), value: company.legalRepresentative?.name },
    { label: t('form.dualRole'), value: company.isDualRoleAllowed ? t('yes') : null },
    { label: t('detail.status'), value: t(`status.${company.status}`) },
  ];

  return (
    <CompanySection title={t('detail.infoTitle')}>
      <dl className={styles.infoList}>
        {items.map(({ label, value }) => (
          <div key={label} className={styles.infoItem}>
            <dt className={cn(styles.infoLabel, 'mindra-text-xs-regular')}>{label}</dt>
            <dd className={cn(styles.infoValue, 'mindra-text-sm-medium')}>{value}</dd>
          </div>
        ))}
      </dl>
    </CompanySection>
  );
};
