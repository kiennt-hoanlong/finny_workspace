import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

/** The line to mark was closed first, by someone else or by a run, or it is not there. */
export const isOutdatedLine = (error: unknown): boolean =>
  hasErrorCode(error, EApiErrorCode.DiscrepancyAlreadyResolved, EApiErrorCode.DiscrepancyNotFound);
