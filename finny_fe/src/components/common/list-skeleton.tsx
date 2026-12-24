import { cn } from '@/lib/utils';
import { Skeleton } from '@mindra-ui';

import { ConnectionLostState } from './connection-lost-state';
import styles from './list-skeleton.module.css';
import { useOfflineLoad } from './use-connection-lost';

interface IListSkeletonProps {
  rows?: number;
  itemClassName?: string;
}

const DEFAULT_ROWS = 5;

/**
 * Placeholder for any list while its data loads. Match `rows`/`itemClassName` to the real list.
 * Offline the browser holds the read back, so nothing would ever come: it says so (MSG-CHUNG-35).
 */
export const ListSkeleton = ({ rows = DEFAULT_ROWS, itemClassName }: IListSkeletonProps) => {
  const { isOffline, retry } = useOfflineLoad();

  if (isOffline) return <ConnectionLostState onRetry={retry} />;
  return (
    <ul aria-busy="true" className={styles.list}>
      {Array.from({ length: rows }, (_, index) => (
        <li key={index}>
          <Skeleton className={cn(styles.item, itemClassName)} />
        </li>
      ))}
    </ul>
  );
};
