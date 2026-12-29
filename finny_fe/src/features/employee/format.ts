import { EApiErrorCode, EEmployeeWarning } from '@finny/shared';

import { ApiError, getFieldErrors } from '@/lib';
import { formatIsoAsVnDate } from '@mindra-ui';

/** A sentence to show under a field: its key in the `employee` namespace and what it names. */
export interface IFieldMessage {
  field: string;
  key: string;
  mentions: string[];
}

/** The refusals that name a day, which the backend writes as `YYYY-MM-DD` (5i, 5m, L1a). */
const DAY_CODES: ReadonlySet<string> = new Set([
  EApiErrorCode.EmployeeLinkHasResignation,
  EApiErrorCode.HireAfterResignation,
  EApiErrorCode.RehireNotAfterResignation,
]);

/**
 * Every field the backend refused, at once (5a to 5m, Đ2a to Đ2h, N1a, L1a, X1b to X1e). A day is
 * given as the screens write it, `20/01/2027`.
 */
export const readFieldMessages = (error: unknown): IFieldMessage[] =>
  getFieldErrors(error).map(({ field, code, mentions }) => ({
    field,
    key: `error.${code}`,
    mentions: DAY_CODES.has(code) ? mentions.map(formatIsoAsVnDate) : mentions,
  }));

const WARNINGS: ReadonlySet<string> = new Set(Object.values(EEmployeeWarning));

/** A warning to accept before sending again (5j, Đ2f, Đ2g, N1c, step 3, X1); `null` otherwise. */
export const readWarning = (
  error: unknown,
): { code: EEmployeeWarning; mentions: string[] } | null =>
  error instanceof ApiError && WARNINGS.has(error.code)
    ? { code: error.code as EEmployeeWarning, mentions: error.mentions }
    : null;
