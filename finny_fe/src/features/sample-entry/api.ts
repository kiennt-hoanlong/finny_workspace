import { apiClient, emptyResponseSchema } from '@/lib';

import {
  cashFlowTargetsSchema,
  sampleEntryListSchema,
  sampleEntryNextCodeSchema,
  sampleEntrySchema,
} from './schemas';

import type {
  ICashFlowTarget,
  ISampleEntry,
  ISampleEntryCashFlowPreviewInput,
  ISampleEntryInput,
  ISampleEntryListQuery,
  ISampleEntryNextCode,
} from '@finny/shared';

import type { IUpdateSampleEntryVariables } from './types';

const SAMPLE_ENTRIES = '/sample-entries';

const entryPath = (id: string): string => `${SAMPLE_ENTRIES}/${encodeURIComponent(id)}`;

const send = (method: string, body?: unknown) => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

/** The entries by code under the search and filters (4.11 bước 1). */
export const getSampleEntries = async (
  query: ISampleEntryListQuery,
  signal?: AbortSignal,
): Promise<ISampleEntry[]> => {
  const search = new URLSearchParams();
  if (query.search) search.set('search', query.search);
  if (query.voucherTypeId) search.set('voucherTypeId', query.voucherTypeId);
  if (query.expenseItemId) search.set('expenseItemId', query.expenseItemId);
  if (query.origin) search.set('origin', query.origin);
  if (query.status) search.set('status', query.status);
  const suffix = search.size > 0 ? `?${search.toString()}` : '';
  return apiClient(`${SAMPLE_ENTRIES}${suffix}`, sampleEntryListSchema, { signal });
};

/** 4.11 bước 2: the code Finny fills in, such as NV057. */
export const getNextSampleEntryCode = async (signal?: AbortSignal): Promise<ISampleEntryNextCode> =>
  apiClient(`${SAMPLE_ENTRIES}/next-code`, sampleEntryNextCodeSchema, { signal });

/** Issue #71: where the lines being typed go on B03. Reads the mapping, saves nothing. */
export const previewCashFlow = async (
  input: ISampleEntryCashFlowPreviewInput,
  signal?: AbortSignal,
): Promise<ICashFlowTarget[]> =>
  apiClient(`${SAMPLE_ENTRIES}/cash-flow-preview`, cashFlowTargetsSchema, {
    ...send('POST', input),
    signal,
  });

export const createSampleEntry = async (input: ISampleEntryInput): Promise<ISampleEntry> =>
  apiClient(SAMPLE_ENTRIES, sampleEntrySchema, send('POST', input));

export const updateSampleEntry = async ({
  id,
  input,
}: IUpdateSampleEntryVariables): Promise<ISampleEntry> =>
  apiClient(entryPath(id), sampleEntrySchema, send('PATCH', input));

export const deactivateSampleEntry = async (id: string): Promise<ISampleEntry> =>
  apiClient(`${entryPath(id)}/deactivate`, sampleEntrySchema, send('POST'));

export const reactivateSampleEntry = async (id: string): Promise<ISampleEntry> =>
  apiClient(`${entryPath(id)}/reactivate`, sampleEntrySchema, send('POST'));

export const deleteSampleEntry = async (id: string): Promise<void> =>
  apiClient(entryPath(id), emptyResponseSchema, send('DELETE'));
