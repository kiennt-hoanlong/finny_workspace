import {
  EPeriodLockConditionCode,
  IBlockingPeriod,
  ILedgerIncident,
  IPeriodLockCondition,
  IPeriodReconciliationState,
} from '@finny/shared';

/** What the conditions of a lock are read from (QT-66). Periods are `YYYY-MM`. */
export interface ILockConditionFacts {
  period: string;
  /** The earliest period of the company before this one that is still open; `null` for none. */
  earliestOpenBefore: IBlockingPeriod | null;
  /** Draft entries dated in the period. */
  draftCount: number;
  companyName: string;
  hasChiefAccountant: boolean;
  /** (d), FIN-13 QT-55: the run made as the lock was asked; `null` when none was (a reminder). */
  reconciliation: IPeriodReconciliationState | null;
  /** (h), FIN-13 QT-31 f: the data incidents nobody resolved. */
  openIncidents: ILedgerIncident[];
}

type TConditionLine = Omit<IPeriodLockCondition, 'number'>;

const {
  PreviousPeriodsLocked,
  NoDraftEntries,
  BalancesReconciled,
  ChiefAccountantNamed,
  ExceptionReportSeen,
  NoOpenIncident,
} = EPeriodLockConditionCode;

const line = (
  code: EPeriodLockConditionCode,
  isMet: boolean,
  mentions: string[],
): TConditionLine => ({
  code,
  isMet,
  mentions: isMet ? [] : mentions,
  isAwaitingSource: false,
});

/** (g) of QT-66: the monthly exception report of FIN-21 QT-40 is not built; met until it is. */
const EXCEPTION_REPORT_SEEN: TConditionLine = {
  code: ExceptionReportSeen,
  isMet: true,
  mentions: [],
  isAwaitingSource: true,
};

/** (d), 3d: a run that did not finish names the period; one that found differences, how many. */
const composeReconciliation = (facts: ILockConditionFacts): TConditionLine => {
  const run = facts.reconciliation;
  if (run === null) {
    return line(BalancesReconciled, true, []);
  }
  const mentions = run.isFinished
    ? [facts.companyName, String(run.discrepancyCount)]
    : [facts.period];
  return {
    ...line(BalancesReconciled, run.isFinished && run.discrepancyCount === 0, mentions),
    reconciliation: run,
  };
};

/** (h), 3h: the incidents, for the link. */
const composeIncidents = ({ companyName, openIncidents }: ILockConditionFacts): TConditionLine =>
  openIncidents.length === 0
    ? line(NoOpenIncident, true, [])
    : { ...line(NoOpenIncident, false, [companyName]), openIncidents };

/**
 * QT-66, UC 4.4 bước 3 and 3i: the six conditions in the order the dialog numbers them, every one
 * checked so all that fail are told at once.
 */
export const composeLockConditions = (facts: ILockConditionFacts): IPeriodLockCondition[] =>
  [
    facts.earliestOpenBefore === null
      ? line(PreviousPeriodsLocked, true, [])
      : {
          ...line(PreviousPeriodsLocked, false, [facts.period, facts.earliestOpenBefore.period]),
          blockingPeriod: facts.earliestOpenBefore,
        },
    line(NoDraftEntries, facts.draftCount === 0, [facts.period, String(facts.draftCount)]),
    composeReconciliation(facts),
    line(ChiefAccountantNamed, facts.hasChiefAccountant, [facts.companyName]),
    EXCEPTION_REPORT_SEEN,
    composeIncidents(facts),
  ].map((condition, index) => ({ number: index + 1, ...condition }));

export const areConditionsMet = (conditions: readonly IPeriodLockCondition[]): boolean =>
  conditions.every((condition) => condition.isMet);

/** QT-86 b, Bảng 3.1 dòng 5: what the reminder reads without running a reconciliation. */
const REMINDED: ReadonlySet<EPeriodLockConditionCode> = new Set([
  PreviousPeriodsLocked,
  NoDraftEntries,
  ChiefAccountantNamed,
  NoOpenIncident,
]);

export const listUnmetForReminder = (
  conditions: readonly IPeriodLockCondition[],
): EPeriodLockConditionCode[] =>
  conditions
    .filter((condition) => !condition.isMet && REMINDED.has(condition.code))
    .map((condition) => condition.code);
