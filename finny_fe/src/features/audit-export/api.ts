import { IDEMPOTENCY_KEY_HEADER } from '@finny/shared';

import { apiClient, apiNamedFileClient } from '@/lib';

import { auditExportCountSchema, auditExportSchema } from './schemas';

import type { IAuditExport, IAuditExportCount, IAuditLogQuery } from '@finny/shared';

import type { INamedFile } from '@/lib';

const EXPORT_COUNT_PATH = '/audit-logs/export/count';
const EXPORTS_PATH = '/audit-logs/exports';

/**
 * A file of a million lines takes minutes to arrive: the server of this app waits for its answer
 * to start as for any call, then lets its body through, and this is the limit of the whole of it.
 */
export const AUDIT_EXPORT_DOWNLOAD_TIMEOUT_MS = 15 * 60 * 1000;

/** The filters of the list as its address carries them: one left out or empty is not sent. */
const toQueryString = (filter: IAuditLogQuery): string => {
  const query = new URLSearchParams();
  Object.entries(filter).forEach(([key, value]) => {
    if (value !== undefined && value !== '') query.set(key, String(value));
  });
  return `?${query.toString()}`;
};

/** UC-04 steps 1 and 2: how many lines the file would hold, and the newest of them. */
export const getAuditExportCount = (filter: IAuditLogQuery): Promise<IAuditExportCount> =>
  apiClient(`${EXPORT_COUNT_PATH}${toQueryString(filter)}`, auditExportCountSchema);

export interface IAuditExportRequest {
  filter: IAuditLogQuery;
  upToSeq: number;
  /** Sent again with the same key, the request answers the export the first one made. */
  key: string;
}

/** Step 3: asks for the file. Never sent again on its own. */
export const createAuditExport = ({
  filter,
  upToSeq,
  key,
}: IAuditExportRequest): Promise<IAuditExport> =>
  apiClient(EXPORTS_PATH, auditExportSchema, {
    method: 'POST',
    headers: { [IDEMPOTENCY_KEY_HEADER]: key },
    body: JSON.stringify({ filter, upToSeq }),
  });

export const getAuditExport = (id: string): Promise<IAuditExport> =>
  apiClient(`${EXPORTS_PATH}/${id}`, auditExportSchema);

/** Step 5: the file, under the name the backend gives it. */
export const downloadAuditExport = (id: string): Promise<INamedFile> =>
  apiNamedFileClient(`${EXPORTS_PATH}/${id}/file`, {
    timeoutMs: AUDIT_EXPORT_DOWNLOAD_TIMEOUT_MS,
  });
