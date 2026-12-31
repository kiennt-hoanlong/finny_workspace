import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { auditLogFilterOptionsOptions, auditLogOptions, auditLogsOptions } from './queries';
import { auditLogSearchParams } from './search-params';

import type { IAuditLogQuery } from '@finny/shared';

/** The filter, the order, the page and the open line of "Nhật ký truy cập", kept in the URL. */
export const useAuditLogParams = () => useQueryStates(auditLogSearchParams);

/** The page before stays on screen while the next one loads, so the table does not flash empty. */
export const useAuditLogsQuery = (query: IAuditLogQuery) =>
  useQuery({ ...auditLogsOptions(query), placeholderData: keepPreviousData });

export const useAuditLogFilterOptionsQuery = () => useQuery(auditLogFilterOptionsOptions);

export const useAuditLogQuery = (seq: number) => useQuery(auditLogOptions(seq));
