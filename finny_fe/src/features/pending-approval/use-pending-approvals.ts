import { useQueries, useQuery } from '@tanstack/react-query';

import { useFrameDataEnabled, useSessionQuery, useWorkingCompaniesQuery } from '@/features/auth';
import { pendingApprovalsOptions, usePendingApprovalsQuery } from '@/features/employee';
import {
  partnerCodeChangesWaitingForMeOptions,
  usePartnerCodeChangesWaitingForMeQuery,
} from '@/features/partner';
import { useKeptRead } from '@/lib';

import { EPendingApprovalKind } from './config';
import { mergePendingApprovals } from './pending-approval-view';
import { approverStatusOptions } from './queries';

import type { IFailedApprovalSource, TPendingApproval } from './types';

/** The reads behind the count of the frame, one a kind. */
const COUNTED_READS = [pendingApprovalsOptions, partnerCodeChangesWaitingForMeOptions];

interface IRequestCount {
  /**
   * `null` until every kind has been read, or when none is asked for: a part of the requests is
   * never counted as all.
   */
  total: number | null;
  /** Whether something is known to wait, though another kind may not have been read. */
  isAnyWaiting: boolean;
}

const countRequests = (sources: { data?: unknown[] }[]): IRequestCount => {
  const found = sources.reduce((count, { data = [] }) => count + data.length, 0);
  const isComplete = sources.length > 0 && sources.every(({ data }) => data !== undefined);
  return { total: isComplete ? found : null, isAnyWaiting: found > 0 };
};

/**
 * Whether the frame may read what it shows about requests. Not for a user the backend refuses:
 * someone who only has their profile, or whose temporary password is not changed yet.
 */
const useRequestReadsEnabled = (): boolean => {
  const { data: user } = useSessionQuery();
  return useFrameDataEnabled() && user?.mustChangePassword === false;
};

/**
 * Whether "Đề nghị chờ tôi duyệt" shows for the user (FIN-01 UC 4.2 "Mô tả ngắn"): only for someone
 * who may be asked to decide a request, as the backend says on each page. `false` until it has
 * answered, and when it could not be asked: the entry is then left out, never shown by guess.
 */
export const useShowsPendingApprovals = (): boolean => {
  const canRead = useRequestReadsEnabled();
  const { data } = useQuery({ ...approverStatusOptions, enabled: canRead });
  return canRead && data?.showsPendingApprovals === true;
};

/**
 * The requests waiting for the user, of every kind, counted for the frame of every page and the
 * home page (FIN-01 UC 4.1, 4.2). A read that fails or is refused only leaves the total out: the
 * list says what is wrong. Nothing is read, and nothing counted, for someone the entry does not
 * show for.
 */
export const usePendingRequestCount = (): IRequestCount => {
  const isShown = useShowsPendingApprovals();
  return useQueries({ queries: isShown ? COUNTED_READS : [], combine: countRequests });
};

/** How many requests wait for the user, for the account button and its menu (FIN-01 UC 4.2). */
export const usePendingApprovalCount = (): number | null => usePendingRequestCount().total;

interface IPendingApprovals {
  /** The requests read so far; `undefined` until every kind has answered or failed once. */
  rows: TPendingApproval[] | undefined;
  failedSources: IFailedApprovalSource[];
}

/**
 * The requests waiting for the user, of every kind. When one kind could not be read the others
 * still show; when none could, the error is thrown for the page's error screen.
 */
export const usePendingApprovals = (): IPendingApprovals => {
  const activeCompany = useSessionQuery().data?.activeCompany ?? null;
  const { data: companies = [] } = useWorkingCompaniesQuery(activeCompany !== null);
  const payroll = usePendingApprovalsQuery();
  const codeChanges = usePartnerCodeChangesWaitingForMeQuery();
  // Told above the page when a list on screen cannot be read again.
  useKeptRead(payroll, { isKeptWhenRefused: true });
  useKeptRead(codeChanges, { isKeptWhenRefused: true });

  const sources = [
    { kind: EPendingApprovalKind.PayrollAccount, query: payroll },
    { kind: EPendingApprovalKind.PartnerCode, query: codeChanges },
  ];
  // A kind read before keeps its rows when a later read of it fails.
  const failed = sources.filter(({ query }) => query.isFetched && query.data === undefined);
  const isNothingRead = failed.length === sources.length;
  if (isNothingRead && payroll.error && codeChanges.error) throw payroll.error;

  // Once a kind has failed, asking for it again leaves the page as it is, an open dialog included.
  const isWaiting = isNothingRead || sources.some(({ query }) => !query.isFetched);
  return {
    rows: isWaiting
      ? undefined
      : mergePendingApprovals({
          payroll: payroll.data ?? [],
          codeChanges: codeChanges.data ?? [],
          companies,
        }),
    failedSources: failed.map(({ kind, query }) => ({
      kind,
      error: query.error,
      retry: () => {
        void query.refetch();
      },
    })),
  };
};
