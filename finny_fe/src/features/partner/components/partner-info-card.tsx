import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerRoles } from '../format';
import styles from './partner-info-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartner } from '@finny/shared';
import type { TFunction } from 'i18next';

interface IPartnerInfoCardProps {
  partner: IPartner;
}

/**
 * The two default credit terms (table 4.2) as UC 4.3 writes them: "Phải thu: trống · Phải trả: 45".
 * No term is not 0 days, so it reads "trống".
 */
const formatCreditDays = (partner: IPartner, t: TFunction<'partner'>): string => {
  const formatTerm = (days: number | null): string =>
    days === null ? t('detail.noCreditTerm') : String(days);
  return t('detail.creditDays', {
    receivable: formatTerm(partner.receivableCreditDays),
    payable: formatTerm(partner.payableCreditDays),
  });
};

/**
 * Card "Thông tin chung" of design 4.3 (Figma 383:23724): label and value pairs in the order of
 * the design, three to a row on a desktop, two on a tablet, one on a phone. The header tells how
 * the partner came into the directory.
 */
export const PartnerInfoCard = ({ partner }: IPartnerInfoCardProps) => {
  const { t } = useTranslation('partner');
  const roles = formatPartnerRoles(partner, t);
  const items = [
    { label: t('field.code'), value: partner.code },
    { label: t('field.name'), value: partner.name },
    { label: t('field.shortName'), value: partner.shortName },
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
    { label: t('field.contactName'), value: partner.contactName },
    { label: t('field.creditDays'), value: formatCreditDays(partner, t) },
    // The API gives the aliases in alphabetical order.
    {
      label: t('field.aliases'),
      value: partner.aliases.length > 0 ? partner.aliases.join(', ') : null,
    },
  ];

  return (
    <PartnerSectionCard
      note={t('detail.source', { source: t(`source.${partner.source}`) })}
      title={t('detail.infoTitle')}
    >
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
