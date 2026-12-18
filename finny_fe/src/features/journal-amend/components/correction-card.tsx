import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './correction-card.module.css';

import type { ReactNode } from 'react';

interface ICorrectionCardProps {
  title: string;
  /** The note at the right of the title. */
  aside?: string;
  children: ReactNode;
}

/**
 * A card of UF-2 ("Đảo bút toán", "Lịch sử sửa"): the title and its note on a line, a rule, then the
 * content.
 */
export const CorrectionCard = ({ title, aside, children }: ICorrectionCardProps) => {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {aside ? <p className={cn(styles.note, 'mindra-text-xs-regular')}>{aside}</p> : null}
      </div>
      {children}
    </Card>
  );
};
