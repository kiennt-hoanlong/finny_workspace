import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './reversal.module.css';

import type { ReactNode } from 'react';

interface IReversalCardProps {
  title: string;
  /** The note at the right of the title. */
  aside: string;
  children: ReactNode;
}

/** A card of "Đảo bút toán": the title and its note on a line, a rule, then the content. */
export const ReversalCard = ({ title, aside, children }: IReversalCardProps) => {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        <p className={cn(styles.note, 'mindra-text-xs-regular')}>{aside}</p>
      </div>
      {children}
    </Card>
  );
};
