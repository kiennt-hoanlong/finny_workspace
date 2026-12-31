import { infiniteQueryOptions } from '@tanstack/react-query';

import { getAuditRecordHistory } from './api';
import { HISTORY_PAGES } from './config';

import type { IHistoryRange } from '@/lib';

import type { IAuditHistoryTarget } from './types';

export const auditHistoryKeys = {
  all: ['audit-record-history'] as const,
  history: ({ objectType, objectId }: IAuditHistoryTarget, range: IHistoryRange) =>
    [...auditHistoryKeys.all, objectType, objectId, range] as const,
};

export const auditRecordHistoryOptions = (target: IAuditHistoryTarget, range: IHistoryRange) =>
  infiniteQueryOptions({
    queryKey: auditHistoryKeys.history(target, range),
    queryFn: async ({ pageParam }) => getAuditRecordHistory(target, range, pageParam),
    ...HISTORY_PAGES,
  });
