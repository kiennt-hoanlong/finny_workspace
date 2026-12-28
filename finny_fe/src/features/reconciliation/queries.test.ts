import { EApiErrorCode, EReconciliationRunStatus } from '@finny/shared';

import { ApiError } from '@/lib';

import { RECALCULATION_POLL_MS, reconciliationRunOptions } from './queries';

import type { IReconciliationRunDetail } from '@finny/shared';

type TRunOptions = ReturnType<typeof reconciliationRunOptions>;
type TInterval = Extract<TRunOptions['refetchInterval'], (...args: never[]) => unknown>;

const running = { status: EReconciliationRunStatus.Running } as IReconciliationRunDetail;

/** When the watched run is read again, its last read having failed with `reason`. */
const nextReadAfter = (reason: Error | null): unknown => {
  const { refetchInterval } = reconciliationRunOptions(null, RECALCULATION_POLL_MS);
  // As `useRefusedReads` leaves the query: the page keeps what it shows, so there is no `error`.
  const query = { state: { data: running, error: null, fetchFailureReason: reason } };
  return (refetchInterval as TInterval)(query as unknown as Parameters<TInterval>[0]);
};

describe('the watch of a running reconciliation', () => {
  it('goes on while the run does, and after a failure of the server', () => {
    expect(nextReadAfter(null)).toBe(RECALCULATION_POLL_MS);
    expect(nextReadAfter(new ApiError(503, EApiErrorCode.Internal))).toBe(RECALCULATION_POLL_MS);
  });

  it('stops once refused, though the page keeps the run on screen (US-16 E28)', () => {
    expect(nextReadAfter(new ApiError(403, EApiErrorCode.PermissionDenied))).toBe(false);
  });
});
