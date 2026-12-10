import { useId } from 'react';

import { Card, cn } from '@mindra-ui';

import styles from './company.module.css';

import type { ReactNode } from 'react';

interface ICompanySectionProps {
  title: string;
  /** A grey line at the right of the title. */
  note?: string;
  children: ReactNode;
}

/** A card of the company page: its title, a note on the right, then its content. */
export const CompanySection = ({ title, note, children }: ICompanySectionProps) => {
  const titleId = useId();

  return (
    <Card aria-labelledby={titleId} className={styles.tableCard} role="region">
      <div className={styles.cardHeader}>
        <h2 className={cn(styles.cardTitle, 'mindra-text-base-semibold')} id={titleId}>
          {title}
        </h2>
        {note ? <p className={cn(styles.cardNote, 'mindra-text-xs-regular')}>{note}</p> : null}
      </div>
      {children}
    </Card>
  );
};
