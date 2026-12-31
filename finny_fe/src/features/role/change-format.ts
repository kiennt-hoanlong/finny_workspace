import {
  EApiErrorCode,
  ECompanyRole,
  findRoleConflict,
  isRoleRefusal,
  ROLE_CONFLICT_CODES,
} from '@finny/shared';

import { isPasswordRefusal } from '@/features/auth';
import { findStaleRecordText, getErrorTextKey, hasErrorCode } from '@/lib';

import { formatRoleDate, getErrorMentions, joinNames } from './format';

import type { ICompanyRoles, IRoleConflict, IRoleOption } from '@finny/shared';
import type { TFunction } from 'i18next';

type TTranslate = TFunction<['role', 'common']>;

/** Whose roles a sentence is about, and at which company. */
export interface IRoleSubject {
  name: string;
  company: string;
}

/**
 * The order a sentence lists roles in, whatever the order they were chosen in: UC 4.9 step 4 writes
 * "Quản lý, Người lập phiếu"; the others follow QT-24 a.
 */
const ROLES_IN_SENTENCE: readonly ECompanyRole[] = [
  ECompanyRole.Manager,
  ...Object.values(ECompanyRole).filter((role) => role !== ECompanyRole.Manager),
];

export const sortRoles = (roles: readonly ECompanyRole[]): ECompanyRole[] =>
  ROLES_IN_SENTENCE.filter((role) => roles.includes(role));

const findConflict = (
  { companyId, isDualRoleAllowed, options }: ICompanyRoles,
  held: ECompanyRole[],
  requested: ECompanyRole[],
): IRoleConflict | null => {
  const together = findRoleConflict({
    companyId,
    isDualRoleAllowed,
    dualRoleCompanyIds: isDualRoleAllowed ? [companyId] : [],
    held: held.map((role) => ({ companyId, role })),
    requested,
  });
  // With what the person holds at other companies, which only the backend knows.
  const alone = options.flatMap(({ role, conflict }) =>
    conflict && requested.includes(role) ? [conflict] : [],
  );
  const all = [...(together ? [together] : []), ...alone];
  const refusal = all.find(isRoleRefusal);
  if (refusal) return refusal;
  const [first] = all;
  return first ? { ...first, roles: [...new Set(all.flatMap(({ roles }) => roles))] } : null;
};

/** The roles the person holds at the company, as the page read them. */
export const listHeld = (block: ICompanyRoles): ECompanyRole[] =>
  block.roles.map(({ role }) => role);

/** What the roles chosen meet, among themselves and with those held (UC 4.9, 3b, 3c, 3d, 3g). */
export const findChosenConflict = (
  block: ICompanyRoles,
  chosen: ECompanyRole[],
): IRoleConflict | null => findConflict(block, listHeld(block), chosen);

/** What choosing `role` meets, with `chosen` before it. */
export const findChoiceConflict = (
  block: ICompanyRoles,
  chosen: ECompanyRole[],
  role: ECompanyRole,
): IRoleConflict | null => findConflict(block, [...listHeld(block), ...chosen], [role]);

/** Every role of a pair to confirm: the question of 3d leaves Cashier to its sentence. */
export const listPairRoles = ({ roles }: IRoleConflict): ECompanyRole[] =>
  roles.includes(ECompanyRole.CompanyAdmin) ? roles : [...roles, ECompanyRole.Cashier];

const findRoleByName = (name: string, options: IRoleOption[]): ECompanyRole | undefined =>
  options.find((option) => option.name === name)?.role;

/**
 * The conflict a save was refused for: someone changed the roles or the company meanwhile. `null`
 * for another failure, or when a role it names was renamed since the page was read.
 */
export const readConflict = (error: unknown, options: IRoleOption[]): IRoleConflict | null => {
  const code = ROLE_CONFLICT_CODES.find((each) => hasErrorCode(error, each));
  if (!code) return null;
  const roles = getErrorMentions(error).map((name) => findRoleByName(name, options));
  const known = roles.filter((role) => role !== undefined);
  return known.length === roles.length ? { code, roles: known } : null;
};

type TSayRole = (role: ECompanyRole) => string;

/** The sentence of 3b, 3c, 3g, or the question of 3d, 3g. */
export const composeConflictText = (
  { code, roles }: IRoleConflict,
  sayRole: TSayRole,
  t: TTranslate,
): string => {
  if (code === EApiErrorCode.AdministratorExtraRoleForbidden) {
    return t('assign.error.administratorExtra');
  }
  if (code === EApiErrorCode.AdministratorExtraRoleNeedsDualRoles) {
    return t('assign.error.notDualRole');
  }
  if (code === EApiErrorCode.RolePairForbidden) {
    const [accounting = ECompanyRole.Accountant, other = ECompanyRole.Cashier] = roles;
    const key = other === ECompanyRole.Ceo ? 'pairWithDirector' : 'pairWithCashier';
    return t(`assign.error.${key}`, { accounting: sayRole(accounting), other: sayRole(other) });
  }
  if (roles.includes(ECompanyRole.CompanyAdmin)) {
    const extras = sortRoles(roles).filter((role) => role !== ECompanyRole.CompanyAdmin);
    return t('assign.dualRole.administratorQuestion', { roles: joinNames(extras.map(sayRole)) });
  }
  return t('assign.dualRole.question', {
    accounting: joinNames(roles.map(sayRole)),
    cashier: sayRole(ECompanyRole.Cashier),
  });
};

/** A failure no sentence of the use case is about, or `null` when the common one says it better. */
const composeFailedText = (
  error: unknown,
  key: 'assign.error.failed' | 'remove.error.failed',
  t: TTranslate,
): string | null =>
  getErrorTextKey(error) === 'error.unexpected' && !isPasswordRefusal(error) ? t(key) : null;

interface IAssignErrorContext extends IRoleSubject {
  options: IRoleOption[];
  sayRole: TSayRole;
  t: TTranslate;
  tCommon: TFunction<'common'>;
}

/** Why the roles were not assigned (UC 4.9, 3a to 3j, Z1a); `null` leaves it to the common text. */
export const composeAssignErrorText = (
  error: unknown,
  { name, company, options, sayRole, t, tCommon }: IAssignErrorContext,
): string | null => {
  const conflict = readConflict(error, options);
  if (conflict) return composeConflictText(conflict, sayRole, t);
  const staleText = findStaleRecordText(error, tCommon);
  if (staleText) return staleText;
  if (hasErrorCode(error, ...ROLE_CONFLICT_CODES))
    return t('error.changedSinceRead', { ns: 'common' });
  const roles = joinNames(
    getErrorMentions(error).map((roleName) => {
      const role = findRoleByName(roleName, options);
      return role ? sayRole(role) : roleName;
    }),
  );
  if (hasErrorCode(error, EApiErrorCode.RoleAlreadyAssigned)) {
    // Two saves at the same moment: the one that lost is not told which role it was.
    return roles
      ? t('assign.error.assigned', { role: roles, name, company })
      : t('error.doneBySomeoneElse', { ns: 'common' });
  }
  if (hasErrorCode(error, EApiErrorCode.RoleSelfAssignment)) return t('companyRoles.selfAssign');
  if (hasErrorCode(error, EApiErrorCode.CeoRoleNotAssignable)) return t('assign.error.director');
  if (hasErrorCode(error, EApiErrorCode.UserLocked)) return t('assign.error.locked');
  if (hasErrorCode(error, EApiErrorCode.RoleHolderResigned)) {
    const [date = '', at = company] = getErrorMentions(error);
    return t('assign.resigned', { name, date: formatRoleDate(date), company: at });
  }
  if (hasErrorCode(error, EApiErrorCode.RoleNeedsEmployeeRecord)) {
    return t('assign.error.noEmployeeRecord', { roles });
  }
  return composeFailedText(error, 'assign.error.failed', t);
};

/** Why the role was not removed (UC 4.9, G1b, G2a, G2c, Z1a), as `composeAssignErrorText`. */
export const composeRemoveErrorText = (
  error: unknown,
  role: ECompanyRole,
  subject: IRoleSubject,
  { t, tCommon }: { t: TTranslate; tCommon: TFunction<'common'> },
): string | null => {
  const staleText = findStaleRecordText(error, tCommon);
  if (staleText) return staleText;
  if (hasErrorCode(error, EApiErrorCode.LastHolder)) {
    return role === ECompanyRole.Ceo
      ? t('remove.error.lastDirector')
      : t('remove.error.lastAdministrator', { ...subject });
  }
  if (hasErrorCode(error, EApiErrorCode.RoleHolderIsChiefAccountant)) {
    return t('remove.error.chiefAccountant', { ...subject });
  }
  if (hasErrorCode(error, EApiErrorCode.RoleNotAssigned))
    return t('error.doneBySomeoneElse', { ns: 'common' });
  return composeFailedText(error, 'remove.error.failed', t);
};
