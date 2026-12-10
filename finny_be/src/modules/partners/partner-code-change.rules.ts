import {
  ECompanyRole,
  EPartnerCodeChangeSkipReason,
  EPartnerCodeChangeStepStatus,
  IPartnerCodeChangeViewer,
  PARTNER_CODE_CHANGE_STEP_ROLES,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';

/**
 * UC 4.10: where a code change request stands. Pure functions over what the service reads, so the
 * rules of QT-24.2 and QT-24.3 are tested without a database.
 *
 * What the submitter held when sending is fixed (QT-24.3); who holds the roles now is not. While a
 * request waits, a step therefore follows the current holders: the chief accountant step passes to
 * the CEO step when no chief accountant is left but the submitter (QT-24.2 e), and the CEO step to
 * another company's CEO when the request's company has none left (QT-24.2 b). A decision fixes the
 * step it decides, with the company it was decided at.
 */

const { ChiefAccountant, Ceo } = ECompanyRole;
const { Skipped, Waiting, Upcoming, Approved, Rejected, Undecided } = EPartnerCodeChangeStepStatus;
const { SubmitterHoldsRole, NoOtherHolder } = EPartnerCodeChangeSkipReason;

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

const holdsRole = (
  holders: readonly IStepRoleHolder[],
  userId: string,
  role: TPartnerCodeChangeStepRole,
  companyId: string,
): boolean =>
  holders.some(
    (holder) => holder.userId === userId && holder.role === role && holder.companyId === companyId,
  );

const resolveChiefAccountantStep = (
  facts: ICodeChangeFacts,
  { holders }: ICodeChangeDeciders,
): ICodeChangeStepState => {
  const { companyId } = facts;
  if (facts.submitterRoles.includes(ChiefAccountant)) {
    return stepState(ChiefAccountant, companyId, Skipped, SubmitterHoldsRole);
  }
  const decision = decisionOn(facts, ChiefAccountant);
  if (decision) {
    return decidedStep(decision);
  }
  if (!facts.isPending) {
    // The CEO step was decided while this one was not: it had passed on (QT-24.2 e).
    return decisionOn(facts, Ceo)
      ? stepState(ChiefAccountant, companyId, Skipped, NoOtherHolder)
      : stepState(ChiefAccountant, companyId, Undecided);
  }
  const someoneElseHolds = holders.some(
    (holder) =>
      holder.role === ChiefAccountant &&
      holder.companyId === companyId &&
      holder.userId !== facts.submittedById,
  );
  return someoneElseHolds
    ? stepState(ChiefAccountant, companyId, Waiting)
    : stepState(ChiefAccountant, companyId, Skipped, NoOtherHolder);
};

/**
 * The first company, the request's own first, where an active CEO may decide: not the submitter
 * (QT-24.3), not whoever approved the chief accountant step (QT-24.2 d). With nobody anywhere, the
 * request's company: the step then waits for someone to take the role.
 */
const findCeoCompany = (
  facts: ICodeChangeFacts,
  { holders, fallbackCompanyIds }: ICodeChangeDeciders,
  chiefAccountantApproverId: string | null,
): string => {
  const mayDecide = (userId: string): boolean =>
    userId !== facts.submittedById && userId !== chiefAccountantApproverId;
  const candidates = [
    facts.companyId,
    ...fallbackCompanyIds.filter((companyId) => companyId !== facts.companyId),
  ];
  return (
    candidates.find((companyId) =>
      holders.some(
        (holder) =>
          holder.role === Ceo && holder.companyId === companyId && mayDecide(holder.userId),
      ),
    ) ?? facts.companyId
  );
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
  // does not run either, a CEO other than the submitter decides (Q16 of the FIN-03 plan).
  if (facts.submitterRoles.includes(Ceo) && chiefAccountantStep.status !== Skipped) {
    return stepState(Ceo, facts.companyId, Skipped, SubmitterHoldsRole);
  }
  if (!facts.isPending) {
    return stepState(Ceo, facts.companyId, Undecided);
  }
  const companyId = findCeoCompany(
    facts,
    deciders,
    chiefAccountantStep.decision?.decidedById ?? null,
  );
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
 * The step `viewerId` may decide now: the one that waits, by a holder of its role at its company.
 * Never the submitter's (QT-24.3), never a second step by one person (QT-24.2 d, UC 4.10 4d).
 */
const findDecidableRole = (
  facts: ICodeChangeFacts,
  steps: readonly ICodeChangeStepState[],
  viewerId: string,
  { holders }: ICodeChangeDeciders,
): TPartnerCodeChangeStepRole | null => {
  const waiting = steps.find(({ status }) => status === Waiting);
  if (!waiting || viewerId === facts.submittedById) {
    return null;
  }
  if (steps.some(({ decision }) => decision?.decidedById === viewerId)) {
    return null;
  }
  return holdsRole(holders, viewerId, waiting.role, waiting.companyId) ? waiting.role : null;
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
  };
};
