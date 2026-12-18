import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { splitMismatchMentionsSchema } from './schemas';

import type { ICashFlowSplitMismatch } from './types';

/**
 * What the parts of a refused split add up to, against the amount of the line
 * (`CASH_FLOW_SPLIT_MISMATCH`, UC 4.14 4a); `null` for any other failure.
 */
export const readSplitMismatch = (error: unknown): ICashFlowSplitMismatch | null => {
  if (!hasErrorCode(error, EApiErrorCode.CashFlowSplitMismatch)) return null;
  const parsed = splitMismatchMentionsSchema.safeParse(error.mentions);
  if (!parsed.success) return null;
  const [partsTotal, lineAmount] = parsed.data;
  return { partsTotal, lineAmount };
};
