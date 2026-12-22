import { ENumberingRowFilter } from '@finny/shared';

import { apiClient } from '@/lib';

import { numberingRowSchema, numberingScreenSchema, voucherTypeNumberingSchema } from './schemas';

import type {
  INumberingRow,
  INumberingRuleInput,
  INumberingScreen,
  IVoucherTypeNumberingDefault,
} from '@finny/shared';

const NUMBERING_RULES = '/numbering-rules';

const sendJson = (method: string, body: unknown) => ({ method, body: JSON.stringify(body) });

/** The rows of the working company under a filter (4.17 bước 1). */
export const getNumberingScreen = async (
  filter: ENumberingRowFilter,
  signal?: AbortSignal,
): Promise<INumberingScreen> => {
  const suffix =
    filter === ENumberingRowFilter.All ? '' : `?${new URLSearchParams({ filter }).toString()}`;
  return apiClient(`${NUMBERING_RULES}${suffix}`, numberingScreenSchema, { signal });
};

/** The suggestion of a voucher type (4.10), the first way of Thiết lập (QT-72 b). */
export const getVoucherTypeNumbering = async (
  id: string,
  signal?: AbortSignal,
): Promise<IVoucherTypeNumberingDefault> =>
  apiClient(`/voucher-types/${encodeURIComponent(id)}`, voucherTypeNumberingSchema, { signal });

/** Thiết lập: the first rule of the row, or its rule that gave no number yet. */
export const setupNumberingRule = async (input: INumberingRuleInput): Promise<INumberingRow> =>
  apiClient(`${NUMBERING_RULES}/setup`, numberingRowSchema, sendJson('PUT', input));

/** Đổi từ ngày on a rule that gave numbers (QT-73 b). */
export const changeNumberingRuleFromDate = async (
  input: INumberingRuleInput,
): Promise<INumberingRow> =>
  apiClient(`${NUMBERING_RULES}/change-from-date`, numberingRowSchema, sendJson('POST', input));

/** Đổi từ ngày bước 3: every check of the save, nothing saved; the row as it is. */
export const checkNumberingRuleChange = async (
  input: INumberingRuleInput,
): Promise<INumberingRow> =>
  apiClient(
    `${NUMBERING_RULES}/change-from-date?${new URLSearchParams({ checkOnly: 'true' }).toString()}`,
    numberingRowSchema,
    sendJson('POST', input),
  );

/** Xóa a rule that gave no number (Xóa bước 2). */
export const deleteNumberingRule = async (id: string): Promise<INumberingRow> =>
  apiClient(`${NUMBERING_RULES}/${encodeURIComponent(id)}`, numberingRowSchema, {
    method: 'DELETE',
  });
