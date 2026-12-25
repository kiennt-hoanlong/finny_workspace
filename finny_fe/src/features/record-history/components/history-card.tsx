import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './record-history.module.css';

import type { ReactNode } from 'react';

interface IHistoryCardProps {
  title: string;
  /** A grey line at the right of the title. */
  note: string | null;
  children: ReactNode;
}

/** The card of a history shown as a tab of a page (Figma 823:12096, 739:103059). */
export const HistoryCard = ({ title, note, children }: IHistoryCardProps) => {
  const titleId = useId();

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {note === null ? null : (
          <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{note}</p>
        )}
      </div>
      {children}
    </Card>
  );
};
