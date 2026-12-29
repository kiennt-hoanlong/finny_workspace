import {
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
  IPartnerCodeChangeViewer,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';
import { vietnamDay } from '../../common/jobs/daily-time';

/**
 * UC 4.10: where a code change request stands. Pure functions over what the service reads, so the
 * rules of QT-24.2 and QT-24.3 are tested without a database.
 *
 * What the submitter held when sending is fixed (QT-24.3); who holds the roles now is not. While a
 * request waits, a step therefore follows the current holders: the chief accountant step passes to
 * the CEO step when no chief accountant is left but the submitter (QT-24.2 e), and the CEO step to
 * another company's CEO when the request's company has none left (QT-24.2 b). With no other CEO
 * left anywhere it comes back to whoever approved the step before, then to the submitter, so a
 * request never waits for nobody while an active company has an active CEO (QT-24.2 d, QT-24.3 e).
 * A decision fixes the step it decides, with the company it was decided at.
 */

const { ChiefAccountant, Ceo } = ECompanyRole;
const { Skipped, Waiting, Upcoming, Approved, Rejected, Undecided } = EPartnerCodeChangeStepStatus;
const { SubmitterHoldsRole, NoOtherHolder, RemindedTwice } = EPartnerCodeChangeSkipReason;

const STEP_ROLES: readonly ECompanyRole[] = PARTNER_CODE_CHANGE_STEP_ROLES;

/** A role one of the two steps is decided by. */
export const isCodeChangeStepRole = (role: ECompanyRole): role is TPartnerCodeChangeStepRole =>
  STEP_ROLES.includes(role);

/** A decision on a step, as the rules read it. */
export interface ICodeChangeDecision {
  role: TPartnerCodeChangeStepRole;
  isApproved: boolean;
  /** Where the decider held the role. */
  companyId: string;
  decidedById: string;
}

/** A request, as the rules read it. */
export interface ICodeChangeFacts {
  isPending: boolean;
  /** The request's company: the submitter's working company when sending (QT-24.2 a). */
  companyId: string;
  submittedById: string;
  /** The submitter's roles at that company when sending (QT-24.3). */
  submitterRoles: readonly ECompanyRole[];
  decisions: readonly ICodeChangeDecision[];
  /** The chief accountant step passed on: reminded twice, decided by nobody (QT-24.2 e). */
  isChiefAccountantPassedOn: boolean;
}

/** An active user holding the role of a step at a company. */
export interface IStepRoleHolder {
  userId: string;
  companyId: string;
  role: TPartnerCodeChangeStepRole;
}

/** Who could decide the steps now. */
export interface ICodeChangeDeciders {
  /** Every active user holding the chief accountant or CEO role, at any company. */
  holders: readonly IStepRoleHolder[];
  /**
   * Where the CEO step goes, in turn, when the request's company has no CEO left to decide it: the
   * root company (Hoàn Long), then the others by code (QT-24.2 b). Active companies only.
   */
  fallbackCompanyIds: readonly string[];
}

/** One row of "Các bước duyệt". */
export interface ICodeChangeStepState {
  role: TPartnerCodeChangeStepRole;
  /** The company whose holders of `role` decide the step, or decided it. */
  companyId: string;
  status: EPartnerCodeChangeStepStatus;
  /** Set exactly when `status` is SKIPPED. */
  skipReason: EPartnerCodeChangeSkipReason | null;
  /** Set exactly when `status` is APPROVED or REJECTED. */
  decision: ICodeChangeDecision | null;
}

/** A company of the group, as the order of the CEO step reads it. */
export interface IFallbackCompany {
  id: string;
  isRoot: boolean;
  isActive: boolean;
}

/**
 * The root company (Hoàn Long) first, then the others as given (QT-24.2 b). An inactive company
 * takes no step: its people only look (FIN-01 QT-16.2 a). This is what keeps them out: the commands
 * name no cell, so `AccessGuard` does not look at the working company.
 */
export const toFallbackOrder = (companies: readonly IFallbackCompany[]): string[] =>
  companies
    .filter(({ isActive }) => isActive)
    .sort((first, second) => Number(second.isRoot) - Number(first.isRoot))
    .map(({ id }) => id);

const decisionOn = (
  facts: ICodeChangeFacts,
  role: TPartnerCodeChangeStepRole,
): ICodeChangeDecision | null => facts.decisions.find((decision) => decision.role === role) ?? null;

const stepState = (
  role: TPartnerCodeChangeStepRole,
  companyId: string,
  status: EPartnerCodeChangeStepStatus,
  skipReason: EPartnerCodeChangeSkipReason | null = null,
): ICodeChangeStepState => ({ role, companyId, status, skipReason, decision: null });

const decidedStep = (decision: ICodeChangeDecision): ICodeChangeStepState => ({
  role: decision.role,
  companyId: decision.companyId,
  status: decision.isApproved ? Approved : Rejected,
  skipReason: null,
  decision,
});

/** Each holds the role once at a company (the key of `user_company_roles`), so nobody comes twice. */
const holderIdsAt = (
  holders: readonly IStepRoleHolder[],
  role: TPartnerCodeChangeStepRole,
  companyId: string,
): string[] =>
  holders
    .filter((holder) => holder.role === role && holder.companyId === companyId)
    .map(({ userId }) => userId);

/**
 * Who may decide the chief accountant step: never the submitter, whose request passes to the CEO
 * step when no other chief accountant is left (QT-24.2 e).
 */
const findChiefAccountantIds = (
  facts: ICodeChangeFacts,
  { holders }: ICodeChangeDeciders,
): string[] =>
  holderIdsAt(holders, ChiefAccountant, facts.companyId).filter(
    (userId) => userId !== facts.submittedById,
  );

const resolveChiefAccountantStep = (
  facts: ICodeChangeFacts,
  deciders: ICodeChangeDeciders,
): ICodeChangeStepState => {
  const { companyId } = facts;
  if (facts.submitterRoles.includes(ChiefAccountant)) {
    return stepState(ChiefAccountant, companyId, Skipped, SubmitterHoldsRole);
  }
  const decision = decisionOn(facts, ChiefAccountant);
  if (decision) {
    return decidedStep(decision);
  }
  if (facts.isChiefAccountantPassedOn) {
    return stepState(ChiefAccountant, companyId, Skipped, RemindedTwice);
  }
  if (!facts.isPending) {
    // The CEO step was decided while this one was not: it had passed on (QT-24.2 e).
    return decisionOn(facts, Ceo)
      ? stepState(ChiefAccountant, companyId, Skipped, NoOtherHolder)
      : stepState(ChiefAccountant, companyId, Undecided);
  }
  return findChiefAccountantIds(facts, deciders).length > 0
    ? stepState(ChiefAccountant, companyId, Waiting)
    : stepState(ChiefAccountant, companyId, Skipped, NoOtherHolder);
};

/** Whose turn the CEO step is: the CEOs who may decide it, and the company they hold the role at. */
interface ICeoTurn {
  companyId: string;
  userIds: string[];
}

/**
 * Goes through the request's company, then the others in their order (QT-24.2 b), up to three times:
 * - for a CEO who had no part in the request;
 * - with none left, for whoever approved the chief accountant step (QT-24.2 d);
 * - at last for the submitter, who decides only when nobody else can (QT-24.3 e, UC 4.10 4g).
 *
 * While no active company has an active CEO, the step waits at the request's company, nobody's
 * turn, until someone takes the role: a request is never approved or rejected by itself.
 */
const findCeoTurn = (
  facts: ICodeChangeFacts,
  { holders, fallbackCompanyIds }: ICodeChangeDeciders,
): ICeoTurn => {
  const chiefAccountantApproverId = decisionOn(facts, ChiefAccountant)?.decidedById;
  const isSubmitter = (userId: string): boolean => userId === facts.submittedById;
  const companyIds = new Set([facts.companyId, ...fallbackCompanyIds]);
  const mayDecideInTurn: ((userId: string) => boolean)[] = [
    (userId) => !isSubmitter(userId) && userId !== chiefAccountantApproverId,
    (userId) => !isSubmitter(userId),
    isSubmitter,
  ];
  for (const mayDecide of mayDecideInTurn) {
    for (const companyId of companyIds) {
      const userIds = holderIdsAt(holders, Ceo, companyId).filter(mayDecide);
      if (userIds.length > 0) {
        return { companyId, userIds };
      }
    }
  }
  return { companyId: facts.companyId, userIds: [] };
};

const resolveCeoStep = (
  facts: ICodeChangeFacts,
  deciders: ICodeChangeDeciders,
  chiefAccountantStep: ICodeChangeStepState,
): ICodeChangeStepState => {
  const decision = decisionOn(facts, Ceo);
  if (decision) {
    return decidedStep(decision);
  }
  // QT-24.3 b. A request never goes through with no step at all: when the chief accountant step
  // does not run either, the CEO step does (Q16 of the FIN-03 plan, QT-24.3 e).
  if (facts.submitterRoles.includes(Ceo) && chiefAccountantStep.status !== Skipped) {
    return stepState(Ceo, facts.companyId, Skipped, SubmitterHoldsRole);
  }
  if (!facts.isPending) {
    return stepState(Ceo, facts.companyId, Undecided);
  }
  const { companyId } = findCeoTurn(facts, deciders);
  return stepState(Ceo, companyId, chiefAccountantStep.status === Waiting ? Upcoming : Waiting);
};

/** Both steps, the chief accountant's first (QT-24.2 b). */
export const resolveCodeChangeSteps = (
  facts: ICodeChangeFacts,
  deciders: ICodeChangeDeciders,
): [ICodeChangeStepState, ICodeChangeStepState] => {
  const chiefAccountantStep = resolveChiefAccountantStep(facts, deciders);
  return [chiefAccountantStep, resolveCeoStep(facts, deciders, chiefAccountantStep)];
};

/** The partner takes the new code once every step is approved or skipped (QT-24.3 c). */
export const areCodeChangeStepsDone = (steps: readonly ICodeChangeStepState[]): boolean =>
  steps.every(({ status }) => status === Approved || status === Skipped);

/**
 * Who may decide the step that waits, of `steps` as resolved for the same facts and deciders:
 * active holders of its role at its company. They alone see "Duyệt" and decide (UC 4.10 4d, 4g),
 * are told when the step comes up and are reminded while it waits (QT-24.4 a, c). Nobody while no
 * step waits, or while the CEO step does and no active company has an active CEO.
 */
export const findWaitingStepDeciderIds = (
  facts: ICodeChangeFacts,
  steps: readonly ICodeChangeStepState[],
  deciders: ICodeChangeDeciders,
): string[] => {
  const waiting = steps.find(({ status }) => status === Waiting);
  if (!waiting) {
    return [];
  }
  return waiting.role === Ceo
    ? findCeoTurn(facts, deciders).userIds
    : findChiefAccountantIds(facts, deciders);
};

/** The step `viewerId` may decide now, or `null`. */
const findDecidableRole = (
  facts: ICodeChangeFacts,
  steps: readonly ICodeChangeStepState[],
  viewerId: string,
  deciders: ICodeChangeDeciders,
): TPartnerCodeChangeStepRole | null => {
  const waiting = steps.find(({ status }) => status === Waiting);
  return waiting && findWaitingStepDeciderIds(facts, steps, deciders).includes(viewerId)
    ? waiting.role
    : null;
};

/**
 * UC 4.10 4d: `viewerId` approved the chief accountant step, so the CEO step, theirs to decide by
 * QT-24.2 b, waits for another CEO (QT-24.2 d).
 */
const isKeptOffCeoStep = (
  facts: ICodeChangeFacts,
  steps: readonly ICodeChangeStepState[],
  viewerId: string,
  deciders: ICodeChangeDeciders,
): boolean => {
  const isCeoStepWaiting = steps.some(({ role, status }) => role === Ceo && status === Waiting);
  if (!isCeoStepWaiting || decisionOn(facts, ChiefAccountant)?.decidedById !== viewerId) {
    return false;
  }
  // Whose turn it would be, had they not approved the step before.
  const turnWithoutIt = findCeoTurn({ ...facts, decisions: [] }, deciders);
  return (
    turnWithoutIt.userIds.includes(viewerId) &&
    !findCeoTurn(facts, deciders).userIds.includes(viewerId)
  );
};

/**
 * What `viewerId` may do with the request now. Nothing while its company is inactive: every write
 * for that company is blocked (QT-24.2 g).
 */
export const findCodeChangeViewerRights = (
  facts: ICodeChangeFacts,
  steps: readonly ICodeChangeStepState[],
  viewerId: string,
  deciders: ICodeChangeDeciders,
  isCompanyActive: boolean,
): IPartnerCodeChangeViewer => {
  const isOpen = facts.isPending && isCompanyActive;
  return {
    canWithdraw: isOpen && viewerId === facts.submittedById,
    decidableRole: isOpen ? findDecidableRole(facts, steps, viewerId, deciders) : null,
    isKeptOffCeoStep: isOpen && isKeptOffCeoStep(facts, steps, viewerId, deciders),
  };
};

/** What the log adds to an approval that only somebody with a part in the request could give. */
export interface ILastResortMarks {
  approvedOwnRequest?: true;
  approvedBothSteps?: true;
}

/**
 * QT-32 e: the submitter, or whoever approved the step before, approves only when nobody else can
 * (UC 4.10 4g). The line of such an approval says so, for the report of exceptions. `decisions` are
 * those before this one.
 */
export const findLastResortMarks = (
  { submittedById, decisions }: Pick<ICodeChangeFacts, 'submittedById' | 'decisions'>,
  approverId: string,
): ILastResortMarks => ({
  ...(approverId === submittedById && { approvedOwnRequest: true }),
  ...(decisions.some(({ decidedById }) => decidedById === approverId) && {
    approvedBothSteps: true,
  }),
});

/** QT-24.2 e: the chief accountant step passes on once reminded this often, in vain. */
export const CODE_CHANGE_REMINDERS_BEFORE_PASSING_ON = 2;

export interface ICodeChangeReminderInput {
  /**
   * The step that waits. The chief accountant's passes to the CEO step after reminders nobody
   * answered, whoever sent the request (QT-24.3 e); no step comes after the CEO's, so its reminders
   * go on.
   */
  role: TPartnerCodeChangeStepRole;
  /** When the step came up: the request sent, the step before decided, or passed on. */
  waitingSince: Date;
  /** The reminders already sent for the step, and when the last one was. */
  remindersSent: number;
  lastRemindedAt: Date | null;
  /** "Số ngày nhắc lại" (QT-24.4 b). */
  everyDays: number;
  now: Date;
}

export type TCodeChangeReminderAction =
  { kind: 'NONE' } | { kind: 'REMIND'; seq: number; waitedDays: number } | { kind: 'PASS_ON' };

/**
 * What the 08:00 run does for the step that waits (QT-24.4 a, d), in days of the calendar in
 * Vietnam. A reminder once the step, or its last reminder, is "Số ngày nhắc lại" days old, saying
 * how many days the step has waited. Where a third reminder of the chief accountant step would be
 * due, the step passes to the CEO step instead (QT-24.2 e). A run missed for days sends one
 * reminder, and the next comes "Số ngày nhắc lại" days after it.
 */
export const decideCodeChangeReminder = ({
  role,
  waitingSince,
  remindersSent,
  lastRemindedAt,
  everyDays,
  now,
}: ICodeChangeReminderInput): TCodeChangeReminderAction => {
  const today = vietnamDay(now);
  if (today - vietnamDay(lastRemindedAt ?? waitingSince) < everyDays) {
    return { kind: 'NONE' };
  }
  if (role === ChiefAccountant && remindersSent >= CODE_CHANGE_REMINDERS_BEFORE_PASSING_ON) {
    return { kind: 'PASS_ON' };
  }
  return { kind: 'REMIND', seq: remindersSent + 1, waitedDays: today - vietnamDay(waitingSince) };
};

/** A step its deciders were told of, as the request keeps its turns. */
export interface ICodeChangeTurn {
  role: TPartnerCodeChangeStepRole;
  companyId: string;
  /** When the step came up. */
  toldAt: Date;
}

/**
 * What a run of the reminders makes of the step that waits, against the step told of last:
 * - `TOLD`: the same step, or none waits.
 * - `MOVED`: the step moved by itself, because who holds its role changed: the chief accountant
 *   step to the CEO step once no chief accountant is left but the submitter (QT-24.2 e), the CEO
 *   step to another company once its own has no CEO left (QT-24.2 b, UC 4.10 5c, 4g), or back when a
 *   holder is active again. Its deciders are told, and the move logged, once (QT-24.4 c).
 * - `KEEP`: the turn is kept without telling anybody. A request sent before Finny kept turns, or a
 *   step that a decision or a pass-on brought up in a backend that did not keep them: whoever made
 *   it told its deciders then.
 */
export const checkCodeChangeTurn = (
  lastTold: Pick<ICodeChangeTurn, 'role' | 'companyId'> | null,
  steps: readonly ICodeChangeStepState[],
): 'TOLD' | 'MOVED' | 'KEEP' => {
  const waiting = steps.find(({ status }) => status === Waiting);
  if (!waiting) {
    return 'TOLD';
  }
  if (lastTold === null) {
    return 'KEEP';
  }
  if (lastTold.role === waiting.role && lastTold.companyId === waiting.companyId) {
    return 'TOLD';
  }
  const chiefAccountantStep = steps.find(({ role }) => role === ChiefAccountant);
  const isBroughtUp =
    lastTold.role === ChiefAccountant &&
    waiting.role === Ceo &&
    (chiefAccountantStep?.status === Approved || chiefAccountantStep?.skipReason === RemindedTwice);
  return isBroughtUp ? 'KEEP' : 'MOVED';
};

/**
 * When the step of `role` came up, for its reminders (QT-24.4 d): the first of the turns of that
 * role told since the last turn of the other role. A move between companies keeps the step, and
 * its days; a step that came back after the other one waited starts over. `null` without a turn.
 */
export const findWaitingSince = (
  turns: readonly ICodeChangeTurn[],
  role: TPartnerCodeChangeStepRole,
): Date | null =>
  turns.reduce<Date | null>(
    (since, turn) => (turn.role === role ? (since ?? turn.toldAt) : null),
    null,
  );
