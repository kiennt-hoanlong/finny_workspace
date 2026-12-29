import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { cn, Skeleton } from '@mindra-ui';

import styles from './partner-section-rows.module.css';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

interface IPartnerSectionRowsProps<TRow> {
  query: UseQueryResult<TRow[]>;
  /** Says that there is none. Left out by a card that goes with its last row. */
  emptyText?: string;
  children: (rows: TRow[]) => ReactNode;
}

/**
 * What a card of the partner page holds under its header: its rows, that there is none, or why
 * they could not be read. When reading them again fails, the rows already on screen stay under
 * the notice, as the partner itself does on the page.
 */
export const PartnerSectionRows = <TRow,>({
  query,
  emptyText,
  children,
}: IPartnerSectionRowsProps<TRow>) => {
  const getFailureText = useReadFailureText();

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.isPending) {
    return (
      <div aria-busy="true" className={styles.loading}>
        <Skeleton className={styles.skeleton} />
        <Skeleton className={styles.skeleton} />
      </div>
    );
  }
  const notice = query.isError ? (
    <div className={styles.notice}>
      <ReadFailure describeError={getFailureText} error={query.error} onRetry={handleRetry} />
    </div>
  ) : null;
  if (query.isLoadingError) return notice;
  const empty = emptyText ? (
    <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{emptyText}</p>
  ) : null;
  return (
    <>
      {notice}
      {query.data.length > 0 ? children(query.data) : empty}
    </>
  );
};
