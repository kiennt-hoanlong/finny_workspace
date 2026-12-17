import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatCompanyRef, formatOwnershipRatio } from '../format';
import { CompanySection } from './company-section';
import styles from './company.module.css';

import type { ICompanyDetail } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { ReactNode } from 'react';

/** "Kế toán trưởng" of a company without one, in the colour of the warning above (QT-38). */
const NotChosen = () => {
  const { t } = useTranslation('company');
  return <span className={styles.notChosen}>{t('detail.notChosen')}</span>;
};

const getDualRoleText = (company: ICompanyDetail, t: TFunction<'company'>): string =>
  company.isDualRoleAllowed
    ? t('detail.dualRoleCount', { count: company.dualRoleHolderCount })
    : t('no');

/**
 * Card "Thông tin chung" of the company page (Figma 822:12494): the fields of FIN-01 Bảng 4.6 in
 * four columns. The root company has no parent and no ratio (Figma 822:12743). An empty field
 * stays empty.
 */
export const CompanyInfoCard = ({ company }: { company: ICompanyDetail }) => {
  const { t } = useTranslation('company');
  const ratio = company.ownershipRatio
    ? t('detail.percent', { ratio: formatOwnershipRatio(company.ownershipRatio) })
    : null;
  const parent = company.parent ? formatCompanyRef(company.parent) : null;
  const items: { label: string; value: ReactNode }[] = [
    { label: t('form.code'), value: company.code },
    { label: t('form.shortName'), value: company.shortName },
    { label: t('form.taxCode'), value: company.taxCode },
    { label: t('form.currency'), value: company.currency },
    { label: t('form.address'), value: company.address },
    { label: t('form.parent'), value: company.isRoot ? t('detail.rootParent') : parent },
    ...(company.isRoot ? [] : [{ label: t('detail.ownershipRatio'), value: ratio }]),
    { label: t('form.regime'), value: t(`regime.${company.accountingRegime}`) },
    {
      label: t('form.chiefAccountant'),
      value: company.chiefAccountant ? company.chiefAccountant.name : <NotChosen />,
    },
    { label: t('form.legalRepresentative'), value: company.legalRepresentative?.name },
    { label: t('form.dualRole'), value: getDualRoleText(company, t) },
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
