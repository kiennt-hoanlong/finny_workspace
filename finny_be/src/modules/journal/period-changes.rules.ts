import { EJournalRevisionKind } from '@finny/shared';

/** What happened to an entry of a period between two locks of it (FIN-02 QT-22 e). */
export const EPeriodChange = {
  Added: 'ADDED',
  /** Amended in the period, or moved into it or out of it by an amendment. */
  Amended: 'AMENDED',
  Cancelled: 'CANCELLED',
} as const;

export type TPeriodChange = (typeof EPeriodChange)[keyof typeof EPeriodChange];

export interface IEntryTimeline {
  /** The period it is in now, after every revision. */
  periodId: string;
  /** The last posting: an amendment writes it again. */
  postedAt: Date | null;
  /** Oldest first. */
  revisions: readonly {
    kind: EJournalRevisionKind;
    editedAt: Date;
    previousPeriodId: string;
    previousPostedAt: Date;
  }[];
}

/** After `from`, when the period was locked before, and up to `to`, when it is locked again. */
export interface IPeriodWindow {
  periodId: string;
  from: Date;
  to: Date;
}

export interface IPeriodChange {
  change: TPeriodChange;
  /** The period an amendment took it from, when it was not in this one at `from`. */
  movedFromPeriodId: string | null;
  /** The period an amendment put it in, when it is not in this one at `to`. */
  movedToPeriodId: string | null;
}

/**
 * What the period lost or gained by one entry in the window, as a whole; `null` when nothing. One
 * that came and went in the window left nothing behind. A reversal changes only the entry that
 * reverses: the original keeps its number and its checksum (QT-31 e).
 */
export const findPeriodChange = (
  { periodId: periodNow, postedAt, revisions }: IEntryTimeline,
  { periodId, from, to }: IPeriodWindow,
): IPeriodChange | null => {
  const isWithin = (at: Date): boolean => from < at && at <= to;
  const [first] = revisions;
  const firstPostedAt = first?.previousPostedAt ?? postedAt;
  const isAdded =
    firstPostedAt !== null &&
    isWithin(firstPostedAt) &&
    (first?.previousPeriodId ?? periodNow) === periodId;
  const moves = revisions
    .map(({ kind, editedAt, previousPeriodId }, index) => ({
      kind,
      editedAt,
      fromId: previousPeriodId,
      toId: revisions[index + 1]?.previousPeriodId ?? periodNow,
    }))
    .filter(
      ({ editedAt, fromId, toId }) =>
        isWithin(editedAt) && (fromId === periodId || toId === periodId),
    );
  if (!isAdded && moves.length === 0) {
    return null;
  }
  const startId = isAdded ? null : (moves[0]?.fromId ?? null);
  const endId = moves.at(-1)?.toId ?? periodId;
  if (startId !== periodId && endId !== periodId) {
    return null;
  }
  const isCancelled = moves.some(({ kind }) => kind === EJournalRevisionKind.Cancel);
  return {
    change: isCancelled
      ? EPeriodChange.Cancelled
      : isAdded
        ? EPeriodChange.Added
        : EPeriodChange.Amended,
    movedFromPeriodId: startId === periodId ? null : startId,
    movedToPeriodId: endId === periodId ? null : endId,
  };
};
