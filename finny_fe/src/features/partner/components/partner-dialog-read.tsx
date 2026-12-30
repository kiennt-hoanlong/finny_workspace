import { ReadFailure } from '@/features/approval';
import { useReadFailureText } from '@/features/list-filter';
import { getReadError } from '@/lib';
import { Skeleton } from '@mindra-ui';

import styles from './partner-dialog-read.module.css';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

interface IPartnerDialogReadProps<TData> {
  query: UseQueryResult<TData>;
  children: (data: TData) => ReactNode;
}

/** What a dialog reads once it is open: what was found, or why it could not be read. */
export const PartnerDialogRead = <TData,>({ query, children }: IPartnerDialogReadProps<TData>) => {
  const getFailureText = useReadFailureText();
  const error = getReadError(query);

  const handleRetry = (): void => {
    void query.refetch();
  };

  if (query.data !== undefined) return children(query.data);
  return error ? (
    <ReadFailure describeError={getFailureText} error={error} onRetry={handleRetry} />
  ) : (
    <Skeleton aria-busy="true" className={styles.skeleton} />
  );
};
