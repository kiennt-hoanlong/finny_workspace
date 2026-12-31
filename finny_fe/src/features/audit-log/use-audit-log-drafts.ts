import { useState } from 'react';

import { formatIsoAsVnDate } from '@mindra-ui';

import { checkDays, getDefaultRange, readSeqText } from './filter-rules';
import { useAuditLogParams } from './hooks';
import { CLEARED_FILTERS } from './search-params';

import type { IHistoryRange } from '@/lib';

import type { IDaysCheck } from './filter-rules';

type TDayBox = keyof IHistoryRange;

export interface IAuditLogDrafts {
  /** What the two date boxes hold: the applied days, or what waits because it cannot be applied. */
  days: IHistoryRange;
  daysCheck: IDaysCheck;
  giveDay: (box: TDayBox, value: string | null) => void;
  /** MSG-CHUNG-17: the box "Số thứ tự" was left with a text that is no line number. */
  isSeqInvalid: boolean;
  giveSeq: (text: string) => void;
  /** "Xóa lọc": every filter back to step 1, what waits in the boxes included. */
  clear: () => void;
  /**
   * The list shows the filter before, since a box holds something it cannot be asked with (E2,
   * E3, filter 9): the days of that filter as the screen writes them, `null` when it had none.
   */
  previous: { range: { from: string; to: string } | null } | null;
}

const isClean = ({ from, to, isBackwards }: IDaysCheck): boolean =>
  from === null && to === null && !isBackwards;

/**
 * The boxes of "Nhật ký truy cập" whose content may be something the list cannot be asked with
 * (UC-02 E2, E3, filter 9). The address holds the last filter that was valid; what is not waits
 * here, is said under its box, and leaves the list as it was.
 */
export const useAuditLogDrafts = (today: string): IAuditLogDrafts => {
  const [params, setParams] = useAuditLogParams();
  const week = getDefaultRange(today);
  const applied = { from: params.from ?? week.from, to: params.to ?? week.to };
  const [draft, setDraft] = useState<IHistoryRange | null>(null);
  const [isSeqInvalid, setIsSeqInvalid] = useState(false);
  const [lastApplied, setLastApplied] = useState(applied);

  // Days set from outside (the back button, a link) replace what waits in the boxes.
  if (applied.from !== lastApplied.from || applied.to !== lastApplied.to) {
    setLastApplied(applied);
    setDraft(null);
  }

  const hasSeq = Boolean(params.seq);
  const days = draft ?? applied;
  const daysCheck = checkDays(days, hasSeq);

  const giveDay = (box: TDayBox, value: string | null): void => {
    const next = { ...days, [box]: value };
    if (!isClean(checkDays(next, false))) {
      setDraft(next);
      return;
    }
    setDraft(null);
    if (next.from !== applied.from || next.to !== applied.to) {
      void setParams({ from: next.from, to: next.to, page: null, line: null });
    }
  };

  const giveSeq = (text: string): void => {
    const { seq, isInvalid } = readSeqText(text);
    setIsSeqInvalid(isInvalid);
    if (!isInvalid && seq !== params.seq) void setParams({ seq, page: null, line: null });
  };

  const clear = (): void => {
    setDraft(null);
    setIsSeqInvalid(false);
    void setParams(CLEARED_FILTERS);
  };

  const isWaiting = !isClean(daysCheck) || isSeqInvalid;
  const range = hasSeq
    ? null
    : { from: formatIsoAsVnDate(applied.from), to: formatIsoAsVnDate(applied.to) };
  return {
    days,
    daysCheck,
    giveDay,
    isSeqInvalid,
    giveSeq,
    clear,
    previous: isWaiting ? { range } : null,
  };
};
