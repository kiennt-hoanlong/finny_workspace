import { useState } from 'react';

import { isRangeBackwards, isUnreadableDay } from '@/lib';

import { useSessionsParams } from './hooks';

import type { IHistoryRange } from '@/lib';

type TAttemptDay = keyof IHistoryRange;

/**
 * "Từ ngày" and "Đến ngày" of the attempts tab (Bảng 3.8), kept in the address. While a box holds a
 * text that is no day, both boxes wait here and the list stays as it was (MSG-CHUNG-16). A range
 * that runs backwards goes to the address too, so its sentence outlives a reload; the list is
 * then asked for without days (`toLoginAttemptQuery`).
 */
export const useAttemptDays = () => {
  const [{ from, to }, setParams] = useSessionsParams();
  const [draft, setDraft] = useState<IHistoryRange | null>(null);
  const [lastDays, setLastDays] = useState({ from, to });

  // Days set from outside (the back button, a link) replace what waits in the boxes.
  if (from !== lastDays.from || to !== lastDays.to) {
    setLastDays({ from, to });
    setDraft(null);
  }

  const shown = draft ?? { from, to };

  const give = (box: TAttemptDay, value: string | null): void => {
    const next = { ...shown, [box]: value };
    if (isUnreadableDay(next.from) || isUnreadableDay(next.to)) {
      setDraft(next);
      return;
    }
    setDraft(null);
    if (next.from !== from || next.to !== to) void setParams({ ...next, page: null });
  };

  return {
    from: shown.from,
    to: shown.to,
    isBackwards: draft === null && isRangeBackwards({ from, to }),
    /** The state of one box, for its `DayFilterBox`. */
    filterOf: (box: TAttemptDay) => ({
      box: {
        value: shown[box],
        onValueChange: (value: string | null): void => give(box, value),
      },
      hasDraft: isUnreadableDay(shown[box]),
    }),
  };
};
