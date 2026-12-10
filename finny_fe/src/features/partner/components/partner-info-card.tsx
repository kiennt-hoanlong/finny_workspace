import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerRoles } from '../format';
import styles from './partner-info-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartner } from '@finny/shared';

interface IPartnerInfoCardProps {
  partner: IPartner;
}

/**
 * Card "Thông tin chung" of design 4.3 (Figma 383:23724): label and value pairs in the order of
 * the design, three to a row on a desktop, two on a tablet, one on a phone.
 */
export const PartnerInfoCard = ({ partner }: IPartnerInfoCardProps) => {
  const { t } = useTranslation('partner');
  const roles = formatPartnerRoles(partner, t);
  const items = [
    { label: t('field.code'), value: partner.code },
    { label: t('field.name'), value: partner.name },
    { label: t('field.kind'), value: t(`kind.${partner.kind}`) },
    { label: t('field.taxCode'), value: partner.taxCode },
    { label: t('field.roles'), value: roles === '' ? null : roles },
    {
      label: t('field.internalCompany'),
      value: partner.internalCompany ? partner.internalCompany.name : t('detail.notInternal'),
    },
    { label: t('field.address'), value: partner.address },
    { label: t('field.email'), value: partner.email },
    { label: t('field.phone'), value: partner.phone },
  ];

  return (
    <PartnerSectionCard title={t('detail.infoTitle')}>
      <dl className={styles.list}>
        {items.map(({ label, value }) => (
          <div key={label} className={styles.item}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
            <dd className={cn(styles.value, 'mindra-text-sm-medium')}>
              {value ?? t('detail.none')}
            </dd>
          </div>
        ))}
      </dl>
    </PartnerSectionCard>
  );
};
