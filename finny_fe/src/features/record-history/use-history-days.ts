import { useState } from 'react';

import { isRangeBackwards } from '@/lib';
import { parseVnDate } from '@mindra-ui';

import { EMPTY_HISTORY_RANGE } from './config';

import type { IHistoryRange } from '@/lib';

export type THistoryDay = keyof IHistoryRange;

/** What a box holds once its text was given: a day, nothing, or a text that is no day. */
type TBoxDay = string | null | typeof NOT_A_DAY;

const NOT_A_DAY = Symbol('not a day');

const isReadable = (day: TBoxDay): day is string | null => day !== NOT_A_DAY;

/** The range of the two boxes; `null` while one of them holds a text that is no day. */
const readRange = ({ from, to }: Record<THistoryDay, TBoxDay>): IHistoryRange | null =>
  isReadable(from) && isReadable(to) ? { from, to } : null;

/**
 * "Từ ngày" and "Đến ngày" of a history (FIN-21 UC-03 step 2). A range that runs backwards is said
 * under the boxes and filters nothing: every change shows, not those of the one day given first. A
 * text that is no day is said under its box and leaves the list as it was.
 */
export const useHistoryDays = (
  range: IHistoryRange,
  onRangeChange: (next: IHistoryRange) => void,
) => {
  const [days, setDays] = useState<Record<THistoryDay, TBoxDay>>(EMPTY_HISTORY_RANGE);
  const readable = readRange(days);

  const give = (box: THistoryDay, day: TBoxDay): void => {
    const nextDays = { ...days, [box]: day };
    setDays(nextDays);
    const given = readRange(nextDays);
    if (given === null) return;
    const next = isRangeBackwards(given) ? EMPTY_HISTORY_RANGE : given;
    if (next.from === range.from && next.to === range.to) return;
    onRangeChange(next);
  };

  return {
    isBackwards: readable !== null && isRangeBackwards(readable),
    isInvalid: (box: THistoryDay): boolean => !isReadable(days[box]),
    /** A day picked in the calendar. */
    giveDay: give,
    /** The text of a box, once Enter is pressed or the box is left. */
    giveText: (box: THistoryDay, text: string): void =>
      give(box, text === '' ? null : (parseVnDate(text) ?? NOT_A_DAY)),
  };
};
