import { apiClient, emptyResponseSchema } from '@/lib';

import {
  cashFlowLookupSchema,
  cashFlowMappingChoicesSchema,
  cashFlowMappingListSchema,
  cashFlowMappingSchema,
} from './schemas';

import type {
  ICashFlowLookup,
  ICashFlowLookupQuery,
  ICashFlowMapping,
  ICashFlowMappingChoices,
  ICashFlowMappingListQuery,
} from '@finny/shared';

import type {
  IDeleteCashFlowMappingVariables,
  IUpdateCashFlowMappingVariables,
  TCreateCashFlowMappingVariables,
} from './types';

const mappingPath = (id: string): string => `/cash-flow-mappings/${encodeURIComponent(id)}`;

const withQuery = (path: string, query: object): string => {
  const search = new URLSearchParams(Object.entries(query)).toString();
  return search === '' ? path : `${path}?${search}`;
};

/** The rows of the table (4.19 bước 1, 2), by direction then by line. */
export const getCashFlowMappings = async (
  query: ICashFlowMappingListQuery,
  signal?: AbortSignal,
): Promise<ICashFlowMapping[]> =>
  apiClient(withQuery('/cash-flow-mappings', query), cashFlowMappingListSchema, { signal });

/** What the selects of the form and of "Thử tra" offer, the accounts apart. */
export const getCashFlowMappingChoices = async (
  signal?: AbortSignal,
): Promise<ICashFlowMappingChoices> =>
  apiClient('/cash-flow-mappings/choices', cashFlowMappingChoicesSchema, { signal });

/** "Xem chỉ tiêu" (4.19 bước 3): reads, saves nothing. */
export const lookUpCashFlow = async (
  query: ICashFlowLookupQuery,
  signal?: AbortSignal,
): Promise<ICashFlowLookup> =>
  apiClient(withQuery('/cash-flow-mappings/lookup', query), cashFlowLookupSchema, { signal });

export const createCashFlowMapping = async (
  input: TCreateCashFlowMappingVariables,
): Promise<ICashFlowMapping> =>
  apiClient('/cash-flow-mappings', cashFlowMappingSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const updateCashFlowMapping = async ({
  id,
  input,
}: IUpdateCashFlowMappingVariables): Promise<ICashFlowMapping> =>
  apiClient(mappingPath(id), cashFlowMappingSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const deleteCashFlowMapping = async ({
  id,
  expectedUpdatedAt,
}: IDeleteCashFlowMappingVariables): Promise<void> =>
  apiClient(withQuery(mappingPath(id), { expectedUpdatedAt }), emptyResponseSchema, {
    method: 'DELETE',
  });
