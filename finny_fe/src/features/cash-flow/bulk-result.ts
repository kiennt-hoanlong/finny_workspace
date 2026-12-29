import { ECashFlowSkipReason } from '@finny/shared';

import { formatMonth } from '@/features/journal';

import type { IBulkAssignCashFlowResult, ICashFlowSkippedLine } from '@finny/shared';
import type { TFunction } from 'i18next';

/** The sentences under the toast, which stands for five seconds; the entries left are counted. */
const NAMED_AT_MOST = 10;

/** "BT-2026-00110 thuộc kỳ 12/2026 đã khóa, giữ chỉ tiêu cũ": why a line was left (5a, 5b). */
const describeSkippedLine = (
  { reason, entryNumber, period, changedByYou }: ICashFlowSkippedLine,
  t: TFunction,
): string =>
  t(changedByYou ? 'cashFlow:bulk.changedByYou' : `cashFlow:bulk.skippedLine.${reason}`, {
    entry: entryNumber,
    period: period ? formatMonth(period.startDate) : '',
  });

const composeTitle = ({ updated, skipped }: IBulkAssignCashFlowResult, t: TFunction): string => {
  const done = t('cashFlow:bulk.done', { count: updated.length });
  if (skipped.length === 0) return done;
  const isAllLocked = skipped.every(({ reason }) => reason === ECashFlowSkipReason.PeriodLocked);
  const key = isAllLocked ? 'cashFlow:bulk.skippedLocked' : 'cashFlow:bulk.skipped';
  return `${done}. ${t(key, { count: skipped.length })}`;
};

/**
 * The toast of route 6.4 (UC 4.14 bước 5, 5a, 5b; Figma 1706:413431): the lines changed and the
 * lines left, then a sentence for each entry left. Both figures are always told.
 */
export const composeBulkResult = (
  result: IBulkAssignCashFlowResult,
  t: TFunction,
): { title: string; description: string } => {
  // Two lines of one entry are left for the same reason: it is told once.
  const reasons = [...new Set(result.skipped.map((line) => describeSkippedLine(line, t)))];
  const told = reasons.slice(0, NAMED_AT_MOST);
  const more = reasons.length - told.length;
  return {
    title: composeTitle(result, t),
    description: [...told, ...(more > 0 ? [t('cashFlow:bulk.more', { count: more })] : [])].join(
      '\n',
    ),
  };
};
