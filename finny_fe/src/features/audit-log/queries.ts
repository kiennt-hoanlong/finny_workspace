import { queryOptions } from '@tanstack/react-query';

import { getAuditLog, getAuditLogFilterOptions, getAuditLogs } from './api';

import type { IAuditLogQuery } from '@finny/shared';

export const auditLogKeys = {
  all: ['audit-logs'] as const,
  lists: () => [...auditLogKeys.all, 'list'] as const,
  list: (query: IAuditLogQuery) => [...auditLogKeys.lists(), query] as const,
  filterOptions: () => [...auditLogKeys.all, 'filter-options'] as const,
  detail: (seq: number) => [...auditLogKeys.all, 'detail', seq] as const,
};

export const auditLogsOptions = (query: IAuditLogQuery) =>
  queryOptions({
    queryKey: auditLogKeys.list(query),
    queryFn: async () => getAuditLogs(query),
  });

export const auditLogFilterOptionsOptions = queryOptions({
  queryKey: auditLogKeys.filterOptions(),
  queryFn: getAuditLogFilterOptions,
});

export const auditLogOptions = (seq: number) =>
  queryOptions({
    queryKey: auditLogKeys.detail(seq),
    queryFn: async () => getAuditLog(seq),
  });
