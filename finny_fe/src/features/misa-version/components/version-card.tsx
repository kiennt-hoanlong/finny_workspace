import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './comparison.module.css';

import type { ReactNode } from 'react';

interface IVersionCardProps {
  title: string;
  /** The note at the right of the title. */
  note?: string | null;
  children: ReactNode;
}

/** A card of the page that compares the two versions of an entry: its title over a rule. */
export const VersionCard = ({ title, note, children }: IVersionCardProps) => {
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {note ? <p className={cn(styles.note, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      {children}
    </Card>
  );
};
