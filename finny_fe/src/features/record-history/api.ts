import { apiClient, auditRecordHistorySchema, composeHistoryQuery } from '@/lib';

import type { IAuditRecordHistory } from '@finny/shared';

import type { IHistoryPage, IHistoryRange } from '@/lib';

import type { IAuditHistoryTarget } from './types';

/** The history of the record of an audit line, as the access log opens it (FIN-21 UC-02 step 6). */
export const getAuditRecordHistory = async (
  { objectType, objectId }: IAuditHistoryTarget,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IAuditRecordHistory> => {
  const record = new URLSearchParams({ objectType, objectId });
  return apiClient(
    `/audit-record-history?${record.toString()}&${composeHistoryQuery(range, page)}`,
    auditRecordHistorySchema,
  );
};
