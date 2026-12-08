import { cn } from '@/lib/utils';
import { Skeleton } from '@mindra-ui';

import styles from './list-skeleton.module.css';

interface IListSkeletonProps {
  rows?: number;
  itemClassName?: string;
}

const DEFAULT_ROWS = 5;

/** Placeholder for any list while its data loads. Match `rows`/`itemClassName` to the real list. */
export const ListSkeleton = ({ rows = DEFAULT_ROWS, itemClassName }: IListSkeletonProps) => (
  <ul aria-busy="true" className={styles.list}>
    {Array.from({ length: rows }, (_, index) => (
      <li key={index}>
        <Skeleton className={cn(styles.item, itemClassName)} />
      </li>
    ))}
  </ul>
);
