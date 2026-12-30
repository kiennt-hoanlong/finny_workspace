import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import styles from './partner-field-list.module.css';

import type { IPartnerField } from '../types';

interface IPartnerFieldListProps {
  fields: IPartnerField[];
}

/**
 * Label and value pairs of a card, as "Thông tin chung" of design 4.3 lays them out: three to a
 * row on a desktop, two on a tablet, one on a phone. A missing value reads "—". The card "Yêu cầu" of
 * design 4.10 and the snapshot of a merge use it too.
 */
export const PartnerFieldList = ({ fields }: IPartnerFieldListProps) => {
  const { t } = useTranslation('partner');

  return (
    <dl className={styles.list}>
      {fields.map(({ label, value }) => (
        <div key={label} className={styles.item}>
          <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
          <dd className={cn(styles.value, 'mindra-text-sm-medium')}>
            {value ?? t('companySetting.none')}
          </dd>
        </div>
      ))}
    </dl>
  );
};
