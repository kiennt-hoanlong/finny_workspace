import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './entry-form.module.css';

import type { ReactNode } from 'react';

interface IEntryCardProps {
  title: string;
  /** At the right of the title: a note, or the choice of the way to type the lines. */
  aside?: ReactNode;
  children: ReactNode;
}

/**
 * A card of the entry form (Figma 736:290155): the title on a line of its own, a rule, then the
 * content. Each card is a region named by its title.
 */
export const EntryCard = ({ title, aside, children }: IEntryCardProps) => {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </Card>
  );
};
