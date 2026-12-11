import { EEmployeeWarning, ERecordHistoryChange } from '@finny/shared';

import { ApiError, getFieldErrors } from '@/lib';

import type { IRecordHistoryEntry } from '@finny/shared';

/** A sentence to show under a field: its key in the `employee` namespace and what it names. */
export interface IFieldMessage {
  field: string;
  key: string;
  mentions: string[];
}

/** Every field the backend refused, at once (5a to 5k, Đ2a to Đ2h, N1a, L1a, X1b to X1e). */
export const readFieldMessages = (error: unknown): IFieldMessage[] =>
  getFieldErrors(error).map(({ field, code, mentions }) => ({
    field,
    key: `error.${code}`,
    mentions,
  }));

const WARNINGS: ReadonlySet<string> = new Set(Object.values(EEmployeeWarning));

/** A warning to accept before sending again (5j, Đ2f, Đ2g, N1c, step 3, X1); `null` otherwise. */
export const readWarning = (
  error: unknown,
): { code: EEmployeeWarning; mentions: string[] } | null =>
  error instanceof ApiError && WARNINGS.has(error.code)
    ? { code: error.code as EEmployeeWarning, mentions: error.mentions }
    : null;

/** What a history row did, as a key of the `employee` namespace. */
export const getHistoryChangeKey = ({
  change,
  field,
}: Pick<IRecordHistoryEntry, 'change' | 'field'>): string =>
  change === ERecordHistoryChange.Updated && field
    ? `history.field.${field}`
    : `history.change.${change}`;
