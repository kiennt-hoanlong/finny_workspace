import { IApprovalViewerRights } from '@finny/shared';
import { vietnamDay } from '../../common/jobs/daily-time';

/**
 * FIN-21 UC 4.9: who decides a request and when its decider is reminded. Pure functions over what
 * the service reads, so QT-36 and QT-38.2 are tested without a database.
 */

/** A company as the fallback order reads it. */
export interface IFallbackCompany {
  id: string;
  code: string;
  /** The parent company of the group (Hoàn Long). */
  isRoot: boolean;
  isActive: boolean;
}

/** An active user holding the CEO role at a company. */
export interface ICeoHolder {
  userId: string;
  companyId: string;
}

/** Who decides a request now: the CEOs of one company, never its requester. */
export interface IApprovalDeciders {
  companyId: string;
  userIds: string[];
}

/** FIN-01 QT-26.1c b: Hoàn Long first, then the other active companies by code. */
export const composeFallbackOrder = (companies: readonly IFallbackCompany[]): string[] =>
  companies
    .filter((company) => company.isActive)
    .sort((a, b) => Number(b.isRoot) - Number(a.isRoot) || a.code.localeCompare(b.code))
    .map((company) => company.id);

/**
 * QT-36.1, QT-36.3: the CEOs of the request's company other than the requester; with none, the
 * first company of the fallback order that has one. `null` when nobody else is CEO anywhere (1c).
 * It is worked out again whenever it is needed: who holds the role changes while a request waits.
 */
export const resolveApprovalDeciders = (
  facts: { companyId: string; requesterId: string },
  holders: readonly ICeoHolder[],
  fallbackCompanyIds: readonly string[],
): IApprovalDeciders | null => {
  const candidates = [
    facts.companyId,
    ...fallbackCompanyIds.filter((companyId) => companyId !== facts.companyId),
  ];
  for (const companyId of candidates) {
    const userIds = holders
      .filter((holder) => holder.companyId === companyId && holder.userId !== facts.requesterId)
      .map((holder) => holder.userId);
    if (userIds.length > 0) {
      return { companyId, userIds };
    }
  }
  return null;
};

/** 4, 4a, 6c, 6e: what one viewer may do on a request. */
export const findApprovalRights = (
  facts: {
    isPending: boolean;
    isCompanyActive: boolean;
    requesterId: string;
    deciderIds: readonly string[];
  },
  viewerId: string,
): IApprovalViewerRights => {
  const isOpen = facts.isPending && facts.isCompanyActive;
  return {
    canDecide: isOpen && facts.deciderIds.includes(viewerId),
    canWithdraw: isOpen && facts.requesterId === viewerId,
  };
};

/**
 * QT-38.2: due once the request has waited `days` days, then every `days` days, counted in
 * Vietnam days from its creation; at most once a day. A missed run is caught up with one reminder.
 */
export const isReminderDue = (
  request: { createdAt: Date; lastRemindedAt: Date | null },
  now: Date,
  days: number,
): boolean => {
  const start = vietnamDay(request.createdAt);
  const today = vietnamDay(now);
  const step = (day: number): number => Math.floor((day - start) / days);
  if (step(today) < 1) {
    return false;
  }
  if (!request.lastRemindedAt) {
    return true;
  }
  const last = vietnamDay(request.lastRemindedAt);
  return last < today && step(today) > step(last);
};

/**
 * 4.9 bước 4: the requester, whoever may decide it now and whoever decided it see a request,
 * whatever its status; nobody else learns it exists. A second click on a decided request thus
 * gets 6f, not "not found" (E45).
 */
export const maySeeRequest = (
  facts: { requesterId: string; decidedById: string | null; deciderIds: readonly string[] },
  viewerId: string,
): boolean =>
  facts.requesterId === viewerId ||
  facts.decidedById === viewerId ||
  facts.deciderIds.includes(viewerId);
