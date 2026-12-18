import { cn } from '@mindra-ui';

import styles from './reconciliation.module.css';

interface ICardHeadProps {
  title: string;
  /** The muted words at the end of the row. */
  aside?: string;
}

/** The header row of every card of the screen: its title, and a note at the end. */
export const CardHead = ({ title, aside }: ICardHeadProps) => (
  <div className={styles.cardHeader}>
    <h2 className={cn(styles.cardHeading, 'mindra-text-base-semibold')}>{title}</h2>
    {aside ? <span className={cn(styles.cardAside, 'mindra-text-xs-regular')}>{aside}</span> : null}
  </div>
);
