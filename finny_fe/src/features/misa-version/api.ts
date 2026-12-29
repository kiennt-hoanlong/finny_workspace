import { apiClient } from '@/lib';

import {
  misaClosingResultSchema,
  misaEntryDetailSchema,
  misaEntryHistorySchema,
  misaEntryTakenSchema,
  misaOpenEntriesSchema,
} from './schemas';

import type {
  ICloseMisaPeriodInput,
  IMisaClosingResult,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryTaken,
  IMisaOpenEntry,
} from '@finny/shared';

import type { IEditMisaEntryVariables, IMisaEntryChoiceVariables } from './types';

const MISA_CLOSINGS_PATH = '/misa-closings';

const misaEntryPath = (id: string): string =>
  `/journal-entries/${encodeURIComponent(id)}/misa-version`;

export const getMisaEntry = async (id: string): Promise<IMisaEntryDetail> =>
  apiClient(misaEntryPath(id), misaEntryDetailSchema);

/** What was done to the entry in the MISA version alone, newest first. */
export const getMisaEntryHistory = async (id: string): Promise<IMisaEntryHistoryLine[]> =>
  apiClient(`${misaEntryPath(id)}/history`, misaEntryHistorySchema);

/** "Lưu" of UC 4.18: the original keeps what it says. */
export const editMisaEntry = async ({
  id,
  input,
}: IEditMisaEntryVariables): Promise<IMisaEntryDetail> =>
  apiClient(misaEntryPath(id), misaEntryDetailSchema, {
    method: 'PUT',
    body: JSON.stringify(input),
  });

/** "Giữ bản đã sửa" (UC 4.20 bước 3). */
export const keepMisaEntry = async ({
  id,
  read,
}: IMisaEntryChoiceVariables): Promise<IMisaEntryDetail> =>
  apiClient(`${misaEntryPath(id)}/keep`, misaEntryDetailSchema, {
    method: 'POST',
    body: JSON.stringify(read),
  });

/** "Lấy theo version gốc": the entry leaves the MISA version when its original is cancelled. */
export const takeOriginalEntry = async ({
  id,
  read,
}: IMisaEntryChoiceVariables): Promise<IMisaEntryTaken> =>
  apiClient(`${misaEntryPath(id)}/take-original`, misaEntryTakenSchema, {
    method: 'POST',
    body: JSON.stringify(read),
  });

/** The entries "Chốt version MISA" lists for a period, in the order of the books (UC 4.19 bước 2). */
export const getOpenMisaEntries = async (periodId: string): Promise<IMisaOpenEntry[]> =>
  apiClient(
    `${MISA_CLOSINGS_PATH}/open-entries?${new URLSearchParams({ periodId }).toString()}`,
    misaOpenEntriesSchema,
  );

/** Closes all of the list but what is left open, or nothing of it (UC 4.19 bước 4). */
export const closeMisaPeriod = async (input: ICloseMisaPeriodInput): Promise<IMisaClosingResult> =>
  apiClient(MISA_CLOSINGS_PATH, misaClosingResultSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
