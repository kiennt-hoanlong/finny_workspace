import { useState } from 'react';

import { parseVnDate } from '@mindra-ui';

import { EMPTY_HISTORY_RANGE } from './config';

import type { IHistoryRange } from '@/lib';

export type THistoryDay = keyof IHistoryRange;

/** What a box holds once its text was given: a day, nothing, or a text that is no day. */
type TBoxDay = string | null | typeof NOT_A_DAY;

const NOT_A_DAY = Symbol('not a day');

const isReadable = (day: TBoxDay): day is string | null => day !== NOT_A_DAY;

/**
 * "Từ ngày" and "Đến ngày" of a history (FIN-21 UC-03 step 2). The list follows only a range that
 * can be read: a text that is no day, or a range that runs backwards, is said under the boxes and
 * leaves the list as it was.
 */
export const useHistoryDays = (
  range: IHistoryRange,
  onRangeChange: (next: IHistoryRange) => void,
) => {
  const [days, setDays] = useState<Record<THistoryDay, TBoxDay>>(EMPTY_HISTORY_RANGE);
  const { from, to } = days;
  const isBackwards =
    isReadable(from) && isReadable(to) && from !== null && to !== null && from > to;

  const give = (box: THistoryDay, day: TBoxDay): void => {
    const next = { ...days, [box]: day };
    setDays(next);
    if (!isReadable(next.from) || !isReadable(next.to)) return;
    if (next.from !== null && next.to !== null && next.from > next.to) return;
    if (next.from === range.from && next.to === range.to) return;
    onRangeChange({ from: next.from, to: next.to });
  };

  return {
    isBackwards,
    isInvalid: (box: THistoryDay): boolean => !isReadable(days[box]),
    /** A day picked in the calendar. */
    giveDay: give,
    /** The text of a box, once Enter is pressed or the box is left. */
    giveText: (box: THistoryDay, text: string): void =>
      give(box, text === '' ? null : (parseVnDate(text) ?? NOT_A_DAY)),
  };
};
