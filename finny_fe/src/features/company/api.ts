import { ADMIN_LIST_PAGE_SIZE, COMPANY_SEARCH_MAX_LENGTH } from '@finny/shared';

import { uploadFile } from '@/features/stored-file';
import { apiClient, apiFileClient, composeHistoryQuery, recordHistoryPageSchema } from '@/lib';

import {
  companyCreateOptionsSchema,
  companyDeactivationPreviewSchema,
  companyDetailSchema,
  companyEditOptionsSchema,
  companyListActionsSchema,
  companyPageSchema,
} from './schemas';

import type {
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  IRecordHistoryEntry,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type {
  IAddEvidenceVariables,
  ICompanyListFilter,
  ICreateCompanyVariables,
  IUpdateCompanyVariables,
} from './types';

const companyPath = (id: string): string => `/companies/${encodeURIComponent(id)}`;

/**
 * One page of the companies, in the order of their codes (FIN-01 Bảng 3.8), under the filters.
 */
export const getCompanies = async (
  page: number,
  { q, status, evidenceMissing }: ICompanyListFilter,
): Promise<IPaginatedResponse<ICompanyListItem>> => {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_LIST_PAGE_SIZE) });
  // An address typed by hand may hold more than the box takes, and the backend refuses.
  const term = q.trim().slice(0, COMPANY_SEARCH_MAX_LENGTH);
  if (term) params.set('q', term);
  if (status) params.set('status', status);
  if (evidenceMissing) params.set('evidenceMissing', 'true');
  return apiClient(`/companies?${params.toString()}`, companyPageSchema);
};

export const getCompanyListActions = async (): Promise<ICompanyListActions> =>
  apiClient('/companies/actions', companyListActionsSchema);

export const getCompanyCreateOptions = async (): Promise<ICompanyCreateOptions> =>
  apiClient('/companies/form-options', companyCreateOptionsSchema);

export const getCompanyById = async (id: string): Promise<ICompanyDetail> =>
  apiClient(companyPath(id), companyDetailSchema);

export const getCompanyEditOptions = async (id: string): Promise<ICompanyEditOptions> =>
  apiClient(`${companyPath(id)}/form-options`, companyEditOptionsSchema);

export const getCompanyDeactivationPreview = async (
  id: string,
): Promise<ICompanyDeactivationPreview> =>
  apiClient(`${companyPath(id)}/deactivation-preview`, companyDeactivationPreviewSchema);

/** "Lịch sử thay đổi" of a company, newest first, narrowed to `range` (UC 4.6, step 9). */
export const getCompanyHistory = async (
  id: string,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${companyPath(id)}/history?${composeHistoryQuery(range, page)}`,
    recordHistoryPageSchema,
  );

/** Sent before the save that takes it (S1f): a save refused leaves the company as it was. */
const uploadEvidence = async (file: File): Promise<string> =>
  (await uploadFile('/companies/attachments/upload', file)).storedFileId;

/** The body of a company form, with the file chosen while the mark "Được kiêm nhiệm" is on. */
const withEvidence = async <T extends { isDualRoleAllowed: boolean }>(
  input: T,
  file: File | null,
): Promise<T> =>
  file && input.isDualRoleAllowed
    ? { ...input, evidenceFileId: await uploadEvidence(file) }
    : input;

export const createCompany = async ({
  input,
  evidenceFile,
}: ICreateCompanyVariables): Promise<ICompanyDetail> =>
  apiClient('/companies', companyDetailSchema, {
    method: 'POST',
    body: JSON.stringify(await withEvidence(input, evidenceFile)),
  });

export const updateCompany = async ({
  id,
  input,
  evidenceFile,
}: IUpdateCompanyVariables): Promise<ICompanyDetail> =>
  apiClient(companyPath(id), companyDetailSchema, {
    method: 'PATCH',
    body: JSON.stringify(await withEvidence(input, evidenceFile)),
  });

/** "Tải tệp căn cứ" (UC 4.6, edit flow, step 3): the file becomes the one in use. */
export const addCompanyEvidence = async ({
  companyId,
  evidenceFile,
}: IAddEvidenceVariables): Promise<ICompanyDetail> =>
  apiClient(`${companyPath(companyId)}/evidences`, companyDetailSchema, {
    method: 'POST',
    body: JSON.stringify({ evidenceFileId: await uploadEvidence(evidenceFile) }),
  });

export const deactivateCompany = async (id: string): Promise<ICompanyDetail> =>
  apiClient(`${companyPath(id)}/deactivate`, companyDetailSchema, { method: 'POST', body: '{}' });

export const reactivateCompany = async (id: string): Promise<ICompanyDetail> =>
  apiClient(`${companyPath(id)}/reactivate`, companyDetailSchema, { method: 'POST', body: '{}' });

/** An evidence file of the company, to show or save (UC 4.6, step 4; QT-36c f). */
export const getCompanyEvidenceFile = async ({
  companyId,
  evidenceId,
}: {
  companyId: string;
  evidenceId: string;
}): Promise<Blob> =>
  apiFileClient(`${companyPath(companyId)}/evidences/${encodeURIComponent(evidenceId)}/file`);
