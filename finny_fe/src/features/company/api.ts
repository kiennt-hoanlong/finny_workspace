import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import { apiClient } from '@/lib';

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
  ICreateCompanyInput,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type { IUpdateCompanyVariables } from './types';

const companyPath = (id: string): string => `/companies/${encodeURIComponent(id)}`;

/** One page of every company, in the order of their codes (FIN-01 Bảng 3.8). */
export const getCompanies = async (page: number): Promise<IPaginatedResponse<ICompanyListItem>> =>
  apiClient(`/companies?page=${page}&limit=${ADMIN_LIST_PAGE_SIZE}`, companyPageSchema);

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

export const createCompany = async (input: ICreateCompanyInput): Promise<ICompanyDetail> =>
  apiClient('/companies', companyDetailSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateCompany = async ({
  id,
  input,
}: IUpdateCompanyVariables): Promise<ICompanyDetail> =>
  apiClient(companyPath(id), companyDetailSchema, { method: 'PATCH', body: JSON.stringify(input) });

export const deactivateCompany = async (id: string): Promise<ICompanyDetail> =>
  apiClient(`${companyPath(id)}/deactivate`, companyDetailSchema, { method: 'POST', body: '{}' });
