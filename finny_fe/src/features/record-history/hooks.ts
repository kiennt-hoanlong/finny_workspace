import { useInfiniteQuery } from '@tanstack/react-query';

import { auditRecordHistoryOptions } from './queries';

import type { IHistoryRange } from '@/lib';

import type { IAuditHistoryTarget } from './types';

export const useAuditRecordHistoryQuery = (target: IAuditHistoryTarget, range: IHistoryRange) =>
  useInfiniteQuery(auditRecordHistoryOptions(target, range));
