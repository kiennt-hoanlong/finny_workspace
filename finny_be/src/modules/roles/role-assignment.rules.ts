import { EApiErrorCode, ECompanyRole, ERoleOptionBlock } from '@finny/shared';

const { Accountant, ChiefAccountant, Cashier, Ceo, CompanyAdmin, Manager, Requester } =
  ECompanyRole;

export interface IHeldRole {
  companyId: string;
  role: ECompanyRole;
}

/** What one save of the "Gán vai trò" dialog is checked against (FIN-01 UC 4.9, step 3). */
export interface IAssignmentCheck {
  actorId: string;
  subjectId: string;
  companyId: string;
  isDualRoleAllowed: boolean;
  /** Every company with the dual-role mark: an administrator's extra roles live only there. */
  dualRoleCompanyIds: string[];
  /** Every role the person holds, at every company. */
  held: IHeldRole[];
  requested: ECompanyRole[];
  isDualRoleConfirmed: boolean;
}

export type TAssignmentOutcome =
  { isAllowed: true } | { isAllowed: false; code: EApiErrorCode; mentions: ECompanyRole[] };

const ALLOWED: TAssignmentOutcome = { isAllowed: true };

const refuse = (code: EApiErrorCode, mentions: ECompanyRole[] = []): TAssignmentOutcome => ({
  isAllowed: false,
  code,
  mentions,
});

const ACCOUNTING_ROLES: readonly ECompanyRole[] = [Accountant, ChiefAccountant];
/** What an administrator may also hold, and only at a company with dual roles (QT-45.1 a). */
const ADMINISTRATOR_EXTRAS: readonly ECompanyRole[] = [Manager, Requester];

/** A rule either refuses the save or names the roles of a pair the caller must confirm. */
type TRuleResult = { refusal: TAssignmentOutcome } | { toConfirm: ECompanyRole[] };

const NOTHING_TO_CONFIRM: TRuleResult = { toConfirm: [] };

/**
 * QT-45.1: an administrator, anywhere, holds no other role but Manager and Requester, and those
 * only at companies with the dual-role mark; a new such pair is confirmed (3g).
 */
const checkAdministrator = (check: IAssignmentCheck, after: IHeldRole[]): TRuleResult => {
  if (!after.some(({ role }) => role === CompanyAdmin)) {
    return NOTHING_TO_CONFIRM;
  }
  const others = after.filter(({ role }) => role !== CompanyAdmin);
  if (others.some(({ role }) => !ADMINISTRATOR_EXTRAS.includes(role))) {
    return { refusal: refuse(EApiErrorCode.AdministratorExtraRoleForbidden) };
  }
  if (others.some(({ companyId }) => !check.dualRoleCompanyIds.includes(companyId))) {
    return { refusal: refuse(EApiErrorCode.AdministratorExtraRoleNeedsDualRoles) };
  }
  const isNewPair = check.requested.some(
    (role) => role === CompanyAdmin || ADMINISTRATOR_EXTRAS.includes(role),
  );
  return { toConfirm: isNewPair && others.length > 0 ? [CompanyAdmin] : [] };
};

/**
 * QT-27 at the company of the save: an accounting role never sits with the director role, and
 * sits with Cashier only where dual roles are allowed, after a confirmation (3b, 3c, 3d).
 */
const checkPairs = (check: IAssignmentCheck, here: ECompanyRole[]): TRuleResult => {
  const accounting = here.filter((role) => ACCOUNTING_ROLES.includes(role));
  const first = accounting[0];
  if (first === undefined) {
    return NOTHING_TO_CONFIRM;
  }
  if (here.includes(Ceo)) {
    return { refusal: refuse(EApiErrorCode.RolePairForbidden, [first, Ceo]) };
  }
  if (!here.includes(Cashier)) {
    return NOTHING_TO_CONFIRM;
  }
  if (!check.isDualRoleAllowed) {
    return { refusal: refuse(EApiErrorCode.RolePairForbidden, [first, Cashier]) };
  }
  const isNewPair = check.requested.some(
    (role) => role === Cashier || ACCOUNTING_ROLES.includes(role),
  );
  return { toConfirm: isNewPair ? accounting : [] };
};

/**
 * Whether one save of the dialog may go through (3a to 3h). One role failing refuses them all
 * (QT-46.1 d). The resignation of 3i and the state of the account and the company are read from
 * the database by the caller.
 */
export const checkAssignment = (check: IAssignmentCheck): TAssignmentOutcome => {
  if (check.subjectId === check.actorId) {
    return refuse(EApiErrorCode.RoleSelfAssignment);
  }
  if (check.requested.includes(Ceo)) {
    return refuse(EApiErrorCode.CeoRoleNotAssignable);
  }
  const heldHere = check.held.filter(({ companyId }) => companyId === check.companyId);
  const already = check.requested.find((role) => heldHere.some((held) => held.role === role));
  if (already) {
    return refuse(EApiErrorCode.RoleAlreadyAssigned, [already]);
  }
  const after = [
    ...check.held,
    ...check.requested.map((role) => ({ companyId: check.companyId, role })),
  ];
  const results = [
    checkAdministrator(check, after),
    checkPairs(
      check,
      after.filter(({ companyId }) => companyId === check.companyId).map(({ role }) => role),
    ),
  ];
  const toConfirm: ECompanyRole[] = [];
  for (const result of results) {
    if ('refusal' in result) {
      return result.refusal;
    }
    toConfirm.push(...result.toConfirm);
  }
  if (toConfirm.length > 0 && !check.isDualRoleConfirmed) {
    return refuse(EApiErrorCode.DualRoleConfirmationRequired, toConfirm);
  }
  return ALLOWED;
};

const BARRED_ALWAYS: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.RolePairForbidden,
  EApiErrorCode.AdministratorExtraRoleForbidden,
]);

/**
 * The nine roles of the dialog with the reason a role is greyed out (3a, 3b, 3h). A pair barred
 * only for lack of the dual-role mark (3c, 3g) is not greyed: the save answers with its sentence.
 */
export const listRoleOptions = (
  check: Omit<IAssignmentCheck, 'requested' | 'isDualRoleConfirmed'>,
): { role: ECompanyRole; block: ERoleOptionBlock | null }[] =>
  Object.values(ECompanyRole).map((role) => {
    if (role === Ceo) {
      return { role, block: ERoleOptionBlock.Ceo };
    }
    const outcome = checkAssignment({ ...check, requested: [role], isDualRoleConfirmed: true });
    if (outcome.isAllowed) {
      return { role, block: null };
    }
    if (outcome.code === EApiErrorCode.RoleAlreadyAssigned) {
      return { role, block: ERoleOptionBlock.Assigned };
    }
    const isBarred =
      BARRED_ALWAYS.has(outcome.code) &&
      !(outcome.code === EApiErrorCode.RolePairForbidden && outcome.mentions.includes(Cashier));
    return { role, block: isBarred ? ERoleOptionBlock.ForbiddenPair : null };
  });
