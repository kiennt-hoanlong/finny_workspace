import { ECashFlowSkipReason } from '@finny/shared';

import { formatMonth } from '@/features/journal';

import type { IBulkAssignCashFlowResult, ICashFlowSkippedLine } from '@finny/shared';
import type { TFunction } from 'i18next';

/** The entries of a locked period the toast names; more are counted (chốt 6b V5). */
const NAMED_AT_MOST = 3;

/** "BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ" for the first lines of 5a. */
const nameLockedLines = (skipped: readonly ICashFlowSkippedLine[], t: TFunction): string[] => {
  const locked = skipped.filter(
    (line) => line.reason === ECashFlowSkipReason.PeriodLocked && line.entryNumber && line.period,
  );
  const named = locked.slice(0, NAMED_AT_MOST).map((line) =>
    t('cashFlow:bulk.lockedLine', {
      entry: line.entryNumber,
      period: line.period ? formatMonth(line.period.startDate) : '',
    }),
  );
  const more = locked.length - named.length;
  return more > 0 ? [...named, t('cashFlow:bulk.more', { count: more })] : named;
};

/**
 * The toast of route 6.4 (UC 4.14 bước 5, 5a; Figma 743:76196): the lines changed, then the lines
 * left for each reason, then which entries of a locked period. Both figures are always told.
 */
export const composeBulkResult = (
  { updated, skipped }: IBulkAssignCashFlowResult,
  t: TFunction,
) => {
  const reasons = Object.values(ECashFlowSkipReason).flatMap((reason) => {
    const count = skipped.filter((line) => line.reason === reason).length;
    return count > 0 ? [t(`cashFlow:bulk.skipped.${reason}`, { count })] : [];
  });
  const sentences = [
    t('cashFlow:bulk.done', { count: updated.length }),
    ...reasons,
    ...nameLockedLines(skipped, t),
  ];
  return `${sentences.join('. ')}.`;
};
