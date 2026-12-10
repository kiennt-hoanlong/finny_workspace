import { cn } from '@mindra-ui';

import styles from './partner-field-list.module.css';

import type { ReactNode } from 'react';

export interface IPartnerField {
  /** Unique in the list. */
  label: string;
  value: ReactNode;
}

interface IPartnerFieldListProps {
  fields: IPartnerField[];
}

/**
 * Label and value pairs of a card, as "Thông tin chung" of design 4.3 lays them out: three to a
 * row on a desktop, two on a tablet, one on a phone. The card "Yêu cầu" of design 4.10 uses it too.
 */
export const PartnerFieldList = ({ fields }: IPartnerFieldListProps) => (
  <dl className={styles.list}>
    {fields.map(({ label, value }) => (
      <div key={label} className={styles.item}>
        <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
        <dd className={cn(styles.value, 'mindra-text-sm-medium')}>{value}</dd>
      </div>
    ))}
  </dl>
);
