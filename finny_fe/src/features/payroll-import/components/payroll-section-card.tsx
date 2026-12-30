import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './payroll-section-card.module.css';

import type { ReactNode, Ref } from 'react';

interface IPayrollSectionCardProps {
  ref?: Ref<HTMLDivElement>;
  title: string;
  /** Note at the right of the title, e.g. "3 lần nhập". */
  note?: string;
  /** What can be done with the rows, after the note. */
  action?: ReactNode;
  /**
   * The content is what an earlier page found, kept while the page asked for is read: it fades,
   * and takes neither clicks nor the focus, so nothing is done to a row about to leave.
   */
  isStale?: boolean;
  children: ReactNode;
}

/**
 * A card of the payroll import pages (design 4.16): the title, its note and its button on a line of
 * their own, then a grid that runs edge to edge under the header rule. Each card is a region named
 * by its title, so a screen reader can jump between the cards of a page.
 */
export const PayrollSectionCard = ({
  ref,
  title,
  note,
  action,
  isStale = false,
  children,
}: IPayrollSectionCardProps) => {
  const titleId = useId();

  return (
    <Card ref={ref} aria-labelledby={titleId} className={styles.card} role="region">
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
