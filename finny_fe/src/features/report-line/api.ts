import { apiClient, emptyResponseSchema } from '@/lib';

import {
  reportLineAccountListSchema,
  reportLineAccountSchema,
  reportLineListSchema,
} from './schemas';

import type { EReportTemplate, IReportLine, IReportLineAccount } from '@finny/shared';

import type {
  ICreateReportLineAccountVariables,
  IDeleteReportLineAccountVariables,
  IUpdateReportLineAccountVariables,
} from './types';

const accountsPath = (lineId: string): string =>
  `/report-lines/${encodeURIComponent(lineId)}/accounts`;

const accountPath = (lineId: string, id: string): string =>
  `${accountsPath(lineId)}/${encodeURIComponent(id)}`;

/** Every line of a statement in its order (4.5 bước 2). */
export const getReportLines = async (
  template: EReportTemplate,
  signal?: AbortSignal,
): Promise<IReportLine[]> =>
  apiClient(`/report-lines?template=${template}`, reportLineListSchema, { signal });

/** The rows of a line (4.5 bước 3). */
export const getReportLineAccounts = async (
  lineId: string,
  signal?: AbortSignal,
): Promise<IReportLineAccount[]> =>
  apiClient(accountsPath(lineId), reportLineAccountListSchema, { signal });

export const createReportLineAccount = async ({
  lineId,
  input,
}: ICreateReportLineAccountVariables): Promise<IReportLineAccount> =>
  apiClient(accountsPath(lineId), reportLineAccountSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateReportLineAccount = async ({
  lineId,
  id,
  input,
}: IUpdateReportLineAccountVariables): Promise<IReportLineAccount> =>
  apiClient(accountPath(lineId, id), reportLineAccountSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const deleteReportLineAccount = async ({
  lineId,
  id,
  expectedUpdatedAt,
}: IDeleteReportLineAccountVariables): Promise<void> => {
  const search = new URLSearchParams({ expectedUpdatedAt });
  return apiClient(`${accountPath(lineId, id)}?${search.toString()}`, emptyResponseSchema, {
    method: 'DELETE',
  });
};
