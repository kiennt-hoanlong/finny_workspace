import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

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
  ECompanyStatus,
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  ICreateCompanyInput,
  IRecordHistoryEntry,
} from '@finny/shared';

import type { IHistoryRange, IPaginatedResponse } from '@/lib';

import type { IUpdateCompanyVariables } from './types';

const companyPath = (id: string): string => `/companies/${encodeURIComponent(id)}`;

/**
 * One page of the companies, in the order of their codes (FIN-01 Bảng 3.8); `status` keeps those
 * in it, `null` every one.
 */
export const getCompanies = async (
  page: number,
  status: ECompanyStatus | null,
): Promise<IPaginatedResponse<ICompanyListItem>> => {
  const params = new URLSearchParams({ page: String(page), limit: String(ADMIN_LIST_PAGE_SIZE) });
  if (status) params.set('status', status);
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
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(`${companyPath(id)}/history?${composeHistoryQuery(range)}`, recordHistoryPageSchema);

export const createCompany = async (input: ICreateCompanyInput): Promise<ICompanyDetail> =>
  apiClient('/companies', companyDetailSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateCompany = async ({
  id,
  input,
}: IUpdateCompanyVariables): Promise<ICompanyDetail> =>
  apiClient(companyPath(id), companyDetailSchema, { method: 'PATCH', body: JSON.stringify(input) });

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
