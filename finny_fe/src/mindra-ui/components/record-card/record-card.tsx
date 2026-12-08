import { cn } from '../../utils';
import styles from './record-card.module.css';

import type { ComponentProps, ReactNode } from 'react';

type TRecordCardProps = Omit<ComponentProps<'article'>, 'title'> & {
  /** e.g. the voucher number; may be a link. */
  title: ReactNode;
  amount?: ReactNode;
  description?: ReactNode;
  /** e.g. "06/12/2026 · Điện lạnh Hoà Phát". */
  meta?: ReactNode;
  /** e.g. a Badge. */
  status?: ReactNode;
};

/** Figma "Record Card": one record as a card, replacing a grid row on Mobile. */
export const RecordCard = ({
  title,
  amount,
  description,
  meta,
  status,
  className,
  ...props
}: TRecordCardProps) => (
  <article className={cn(styles.card, className)} {...props}>
    <div className={styles.top}>
      <span className={styles.title}>{title}</span>
      {amount ? <span className={styles.amount}>{amount}</span> : null}
    </div>
    {description ? <p className={styles.description}>{description}</p> : null}
    <div className={styles.bottom}>
      <span className={styles.meta}>{meta}</span>
      {status}
    </div>
  </article>
);
