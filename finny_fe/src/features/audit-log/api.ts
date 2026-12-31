import { apiClient } from '@/lib';

import { auditLogDetailSchema, auditLogFilterOptionsSchema, auditLogPageSchema } from './schemas';

import type {
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogQuery,
  IAuditLogRow,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/** A filter left out is not sent, so it filters nothing. */
const toQueryString = (query: IAuditLogQuery): string => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined) params.set(key, String(value));
  });
  return `?${params.toString()}`;
};

/** FIN-21 UC-02 steps 1 to 4: one page of the lines the viewer may see. */
export const getAuditLogs = async (
  query: IAuditLogQuery,
): Promise<IPaginatedResponse<IAuditLogRow>> =>
  apiClient(`/audit-logs${toQueryString(query)}`, auditLogPageSchema);

/** What the boxes "Pháp nhân", "Người thao tác" and "Loại đối tượng" offer. */
export const getAuditLogFilterOptions = async (): Promise<IAuditLogFilterOptions> =>
  apiClient('/audit-logs/filter-options', auditLogFilterOptionsSchema);

/** UC-02 step 5: everything one line holds. */
export const getAuditLog = async (seq: number): Promise<IAuditLogDetail> =>
  apiClient(`/audit-logs/${seq}`, auditLogDetailSchema);
