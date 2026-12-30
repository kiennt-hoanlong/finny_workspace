import { uploadFile } from '@/features/stored-file';
import { apiClient, apiFileClient } from '@/lib';

import {
  openDiscrepancyPageSchema,
  reconciliationRunDetailSchema,
  reconciliationRunPageSchema,
  reconciliationRunSchema,
  resolvedDiscrepanciesSchema,
} from './schemas';

import type {
  IOpenDiscrepancyGroup,
  IOpenDiscrepancyListQuery,
  IRecalculateBalancesInput,
  IReconciliationRun,
  IReconciliationRunDetail,
  IReconciliationRunListQuery,
  IResolvedDiscrepancies,
  IUploadedStoredFile,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type {
  IDiscrepancyAttachmentRef,
  IReconciliationRunQuery,
  IResolveDiscrepancyVariables,
} from './types';

const RECONCILIATION_PATH = '/balance-reconciliation';
const RUNS_PATH = `${RECONCILIATION_PATH}/runs`;

const discrepancyPath = (id: string): string =>
  `${RECONCILIATION_PATH}/discrepancies/${encodeURIComponent(id)}`;

/** A filter left out, empty, or a flag that is off, is not sent. */
const toQueryString = (query: Record<string, string | number | boolean | undefined>): string => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
  });
  const search = params.toString();
  return search ? `?${search}` : '';
};

/** UC 4.13 bước 6: a page of the runs of the working company, newest first. */
export const getReconciliationRuns = async (
  query: IReconciliationRunListQuery,
  signal?: AbortSignal,
): Promise<IPaginatedResponse<IReconciliationRun>> =>
  apiClient(`${RUNS_PATH}${toQueryString({ ...query })}`, reconciliationRunPageSchema, { signal });

/** Bước 7: a run with one page of the lines it found, or of the lines it closed. */
export const getReconciliationRun = async (
  { id, list, page }: IReconciliationRunQuery,
  signal?: AbortSignal,
): Promise<IReconciliationRunDetail> =>
  apiClient(
    `${RUNS_PATH}/${encodeURIComponent(id)}${toQueryString({ list, page })}`,
    reconciliationRunDetailSchema,
    { signal },
  );

/** "Dòng chưa xử lý": the open lines, one row for each period, account and party. */
export const getOpenDiscrepancies = async (
  query: IOpenDiscrepancyListQuery,
  signal?: AbortSignal,
): Promise<IPaginatedResponse<IOpenDiscrepancyGroup>> =>
  apiClient(
    `${RECONCILIATION_PATH}/open-discrepancies${toQueryString({ ...query })}`,
    openDiscrepancyPageSchema,
    { signal },
  );

/**
 * A file of evidence, kept until a line is marked with it: a PDF, a photo or a workbook of Excel
 * that can be opened (Bảng 4.13, "Tệp đính kèm").
 */
export const uploadEvidenceFile = async (file: File): Promise<IUploadedStoredFile> =>
  uploadFile(`${RECONCILIATION_PATH}/attachments/upload`, file);

/**
 * "Đánh dấu đã xử lý" (QT-58 a): closes every open line of the same period, account and party, and
 * says how many. The files were kept beforehand with `uploadEvidenceFile`.
 */
export const resolveDiscrepancy = async ({
  discrepancyId,
  input,
}: IResolveDiscrepancyVariables): Promise<IResolvedDiscrepancies> =>
  apiClient(`${discrepancyPath(discrepancyId)}/resolve`, resolvedDiscrepanciesSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/**
 * "Tính lại số dư từ sổ" (QT-76). Answers at once with the run, still `RUNNING`: read it again with
 * `getReconciliationRun` until it is done. Never sent twice for one click.
 */
export const recalculateBalances = async (
  input: IRecalculateBalancesInput,
): Promise<IReconciliationRun> =>
  apiClient(`${RECONCILIATION_PATH}/recalculate`, reconciliationRunSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });

/** An evidence file of a line that was marked, to save with `saveBlob`. */
export const downloadDiscrepancyAttachment = async ({
  discrepancyId,
  attachmentId,
}: IDiscrepancyAttachmentRef): Promise<Blob> =>
  apiFileClient(
    `${discrepancyPath(discrepancyId)}/attachments/${encodeURIComponent(attachmentId)}`,
  );
