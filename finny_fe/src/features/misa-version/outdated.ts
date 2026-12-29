import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

/** A refusal that says an entry is no longer what the page read. */
export const isMisaEntryOutdated = (error: Error): boolean =>
  hasErrorCode(
    error,
    EApiErrorCode.MisaEntryChanged,
    EApiErrorCode.MisaEntryChangedByYou,
    EApiErrorCode.MisaEntryHandled,
    EApiErrorCode.MisaEntryNeedsReview,
    EApiErrorCode.MisaEntryNotFound,
  );
