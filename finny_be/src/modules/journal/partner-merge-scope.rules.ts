import { EPeriodLockAction } from '@finny/shared';

/** A merge that was confirmed (FIN-03 UC 4.9). A partner is merged once at most. */
export interface IPartnerMergeStep {
  mergedId: string;
  keptId: string;
  /** `null`: nothing says when, so the merge counts in every view. */
  at: Date | null;
}

/** A line of the lock history of a period (FIN-02 QT-21). */
export interface IPeriodLockChange {
  periodId: string;
  action: EPeriodLockAction;
  at: Date;
}

export interface IPartnerMergeFacts {
  steps: readonly IPartnerMergeStep[];
  /** The periods of the view, all of one company: each company locks its own. */
  periodIds: readonly string[];
  /** Whether each day of the view lies in a period of the company. */
  isWithinPeriods: boolean;
  /**
   * The history of those periods, in any order. Locking a period always writes a line of it, so a
   * period without any was open at every merge, whatever its status says.
   */
  lockChanges: readonly IPeriodLockChange[];
}

/**
 * Under which partner a view shows what was posted to a partner (QT-37, FIN-03 QT-13.4 b).
 *
 * A merge counts in a view unless every period of it was locked when the merge was confirmed: such
 * books read the same for good, also once a period is reopened or locked again. A period that did
 * not exist yet was not locked, and neither were days that lie in no period. A view has one answer
 * for all its days, so that the opening figures, the movements and the closing figures of a row add
 * up. Of merges that follow one another the last one that counts decides (FIN-03 QT-13.5).
 */
export const composeCountedPartnerOf = ({
  steps,
  periodIds,
  isWithinPeriods,
  lockChanges,
}: IPartnerMergeFacts): ((partnerId: string) => string) => {
  const history = lockChanges
    // A new hash after an incident leaves the period locked (QT-22 i).
    .filter(({ action }) => action !== EPeriodLockAction.Rebaseline)
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());

  const wasAllLocked = (at: Date): boolean => {
    const lastAction = new Map(
      history.filter((change) => change.at <= at).map(({ periodId, action }) => [periodId, action]),
    );
    return (
      isWithinPeriods && periodIds.every((id) => lastAction.get(id) === EPeriodLockAction.Lock)
    );
  };

  const stepOf = new Map(
    steps.map(({ mergedId, keptId, at }) => [
      mergedId,
      { keptId, counts: at === null || !wasAllLocked(at) },
    ]),
  );
  return (partnerId) => {
    let countedId = partnerId;
    let step = stepOf.get(partnerId);
    // No more turns than there are merges: rows that lead in a circle must not hang the server.
    for (let turns = stepOf.size; step !== undefined && turns > 0; turns -= 1) {
      if (step.counts) {
        countedId = step.keptId;
      }
      step = stepOf.get(step.keptId);
    }
    return countedId;
  };
};
