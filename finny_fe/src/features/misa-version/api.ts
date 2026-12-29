import { apiClient } from '@/lib';

import { misaEntryDetailSchema, misaEntryHistorySchema, misaEntryTakenSchema } from './schemas';

import type { IMisaEntryDetail, IMisaEntryHistoryLine, IMisaEntryTaken } from '@finny/shared';

import type { IEditMisaEntryVariables, IMisaEntryChoiceVariables } from './types';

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
