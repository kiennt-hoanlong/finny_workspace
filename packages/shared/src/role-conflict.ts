import { EApiErrorCode } from './api-error';
import { ECompanyRole } from './permission';

const { Accountant, ChiefAccountant, Cashier, Ceo, CompanyAdmin, Manager, Requester } =
  ECompanyRole;

/** The answers of FIN-01 UC 4.9 about two roles that meet: three refusals and one question. */
export const ROLE_CONFLICT_CODES = [
  EApiErrorCode.AdministratorExtraRoleForbidden,
  EApiErrorCode.AdministratorExtraRoleNeedsDualRoles,
  EApiErrorCode.RolePairForbidden,
  EApiErrorCode.DualRoleConfirmationRequired,
] as const;

export type TRoleConflictCode = (typeof ROLE_CONFLICT_CODES)[number];

export interface IRoleConflict {
  code: TRoleConflictCode;
  /** The roles its sentence names, as the `mentions` of the error code list them. */
  roles: ECompanyRole[];
}

export interface IHeldRole {
  companyId: string;
  role: ECompanyRole;
}

export interface IRoleConflictCheck {
  /** The company of the save. */
  companyId: string;
  isDualRoleAllowed: boolean;
  /** Every company with the dual-role mark: an administrator's extra roles live only there. */
  dualRoleCompanyIds: string[];
  /** Every role the person holds, at every company. */
  held: IHeldRole[];
  requested: ECompanyRole[];
}

/** The roles that never sit with the director role at one company (QT-27 c). */
export const ACCOUNTING_ROLES: readonly ECompanyRole[] = [Accountant, ChiefAccountant];
/** What an administrator may also hold, and only at a company with dual roles (QT-45.1 a). */
export const ADMINISTRATOR_EXTRA_ROLES: readonly ECompanyRole[] = [Manager, Requester];

const compose = (code: TRoleConflictCode, roles: ECompanyRole[] = []): IRoleConflict => ({
  code,
  roles: [...new Set(roles)],
});

/**
 * QT-45.1: an administrator, anywhere, holds no other role but Manager and Requester, and those
 * only at companies with the dual-role mark; a new such pair is confirmed (3g).
 */
const checkAdministrator = (
  { requested, dualRoleCompanyIds }: IRoleConflictCheck,
  after: IHeldRole[],
): IRoleConflict | null => {
  if (!after.some(({ role }) => role === CompanyAdmin)) return null;
  const others = after.filter(({ role }) => role !== CompanyAdmin);
  if (others.some(({ role }) => !ADMINISTRATOR_EXTRA_ROLES.includes(role))) {
    return compose(EApiErrorCode.AdministratorExtraRoleForbidden);
  }
  if (others.some(({ companyId }) => !dualRoleCompanyIds.includes(companyId))) {
    return compose(EApiErrorCode.AdministratorExtraRoleNeedsDualRoles);
  }
  // A new administrator meets every extra role held; a new extra role is the only one asked about.
  const extras = requested.includes(CompanyAdmin) ? others.map(({ role }) => role) : requested;
  return extras.length > 0
    ? compose(EApiErrorCode.DualRoleConfirmationRequired, [CompanyAdmin, ...extras])
    : null;
};

/**
 * QT-27 at the company of the save: an accounting role never sits with the director role, and
 * sits with Cashier only where dual roles are allowed, after a confirmation (3b, 3c, 3d).
 */
const checkPairs = (
  { companyId, requested, isDualRoleAllowed }: IRoleConflictCheck,
  after: IHeldRole[],
): IRoleConflict | null => {
  const here = after.filter((held) => held.companyId === companyId).map(({ role }) => role);
  const accounting = here.filter((role) => ACCOUNTING_ROLES.includes(role));
  const first = accounting[0];
  if (first === undefined) return null;
  if (here.includes(Ceo)) return compose(EApiErrorCode.RolePairForbidden, [first, Ceo]);
  if (!here.includes(Cashier)) return null;
  if (!isDualRoleAllowed) return compose(EApiErrorCode.RolePairForbidden, [first, Cashier]);
  const isNewPair = requested.some((role) => role === Cashier || ACCOUNTING_ROLES.includes(role));
  return isNewPair ? compose(EApiErrorCode.DualRoleConfirmationRequired, accounting) : null;
};

export const isRoleRefusal = ({ code }: IRoleConflict): boolean =>
  code !== EApiErrorCode.DualRoleConfirmationRequired;

/**
 * What the roles of one save meet among themselves and with those held (FIN-01 UC 4.9, 3b, 3c, 3d,
 * 3g): a refusal first, then a pair to confirm. The backend decides with it at the save, the dialog
 * says it as soon as a role is chosen.
 */
export const findRoleConflict = (check: IRoleConflictCheck): IRoleConflict | null => {
  const after = [
    ...check.held,
    ...check.requested.map((role) => ({ companyId: check.companyId, role })),
  ];
  const conflicts = [checkAdministrator(check, after), checkPairs(check, after)].filter(
    (conflict) => conflict !== null,
  );
  return conflicts.find(isRoleRefusal) ?? conflicts[0] ?? null;
};
