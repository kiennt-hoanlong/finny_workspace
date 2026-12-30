import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './entry-section-card.module.css';

import type { ReactNode } from 'react';

interface IEntrySectionCardProps {
  title: string;
  /** Note at the right of the title, e.g. "2 lần nhập". */
  note?: string;
  /** What can be done with the content, after the note: "Tải tệp lỗi". */
  action?: ReactNode;
  /**
   * The content is what an earlier page found, kept while the page asked for is read: it fades,
   * and takes neither clicks nor the focus, so nothing is done to a row about to leave.
   */
  isStale?: boolean;
  children: ReactNode;
}

/**
 * A card of the entry import pages (design 4.17): the title and its note on a line of their own,
 * then a grid that runs edge to edge under the header rule. Each card is a region named by its
 * title, so a screen reader can jump between the cards of a page.
 */
export const EntrySectionCard = ({
  title,
  note,
  action,
  isStale = false,
  children,
}: IEntrySectionCardProps) => {
  const titleId = useId();

  return (
    <Card aria-labelledby={titleId} className={styles.card} role="region">
      <div className={styles.header}>
        <h2 className={cn(styles.title, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {note ? <p className={cn(styles.note, 'mindra-text-xs-regular')}>{note}</p> : null}
        {action}
      </div>
      <div className={cn(styles.body, isStale && styles.stale)} inert={isStale}>
        {children}
      </div>
    </Card>
  );
};
