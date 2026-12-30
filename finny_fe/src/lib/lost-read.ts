import { isConnectionLost } from './error-text';
import { NetworkError } from './network-error';

import type { QueryState } from '@tanstack/react-query';

/** What a query, or the result of `useQuery`, says of its last read. */
export type TReadState = Pick<QueryState, 'status' | 'fetchStatus' | 'error'>;

/** A first read the browser holds back because it is offline: it has neither data nor an error. */
export const isReadPaused = ({ status, fetchStatus }: TReadState): boolean =>
  status === 'pending' && fetchStatus === 'paused';

/** Whether a read has nothing to show because the connection was lost, before it or during it. */
export const isReadLost = (read: TReadState): boolean =>
  isReadPaused(read) || (read.status === 'error' && isConnectionLost(read.error));

const HELD_BACK = new NetworkError();

/** Why a read failed; one held back offline is a lost connection too (FIN-01 mục 6 dòng 17). */
export const getReadError = (read: TReadState): Error | null =>
  read.error ?? (isReadPaused(read) ? HELD_BACK : null);
