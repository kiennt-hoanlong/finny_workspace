import { ACCOUNTING_ROLES, ADMINISTRATOR_EXTRA_ROLES, ECompanyRole } from '@finny/shared';
import { UserStatus } from '@prisma/client';
import { IRecoveryAccount } from '../users/user-recovery.service';
import { IRoleRemoval } from './admin-command-job';
import { ADMIN_COMMAND_TEXT } from './admin-command.report';
import { INamedCompany } from './admin-command.rules';

const { Ceo, CompanyAdmin } = ECompanyRole;

type THeldRole = IRecoveryAccount['roles'][number];
type TRoleNames = ReadonlyMap<ECompanyRole, string>;

/** The two roles the command gives. */
export type TGivenRole = typeof CompanyAdmin | typeof Ceo;

/** The roles an active company always keeps an active holder of (QT-11). */
export const isGuardedRole = (role: ECompanyRole): boolean => role === CompanyAdmin || role === Ceo;

/** 3f, about the account of any job but the unlock. A resignation first: it locks as well. */
export const findAccountRefusals = (
  { hasResigned, resigningCompanyIds, status }: IRecoveryAccount,
  companies: INamedCompany[],
): string[] => {
  if (hasResigned || companies.some(({ id }) => resigningCompanyIds.includes(id))) {
    return [ADMIN_COMMAND_TEXT.resigned];
  }
  return status === UserStatus.LOCKED ? [ADMIN_COMMAND_TEXT.locked] : [];
};

/** 3d, unless the document says the other administrators cannot do it on screen. */
export const findOtherAdministrators = (
  companies: INamedCompany[],
  otherAdministratorCompanyIds: string[],
  areAdminsUnavailable: boolean,
): string[] =>
  areAdminsUnavailable
    ? []
    : companies
        .filter(({ id }) => otherAdministratorCompanyIds.includes(id))
        .map(({ code }) => ADMIN_COMMAND_TEXT.otherAdministrator(code));

export interface IReissueFacts {
  account: IRecoveryAccount;
  companies: INamedCompany[];
  otherAdministratorCompanyIds: string[];
  areAdminsUnavailable: boolean;
}

/** Whether the account may get a new temporary password: only an administrator does (QT-48a c). */
export const decideReissue = ({
  account,
  companies,
  otherAdministratorCompanyIds,
  areAdminsUnavailable,
}: IReissueFacts): string[] => {
  const refusals = findAccountRefusals(account, companies);
  if (refusals.length > 0) {
    return refusals;
  }
  const without = companies.filter(({ id }) => !holds(account.roles, id, CompanyAdmin));
  if (without.length > 0) {
    return [ADMIN_COMMAND_TEXT.notAdministrator(without.map(({ name }) => name))];
  }
  return findOtherAdministrators(companies, otherAdministratorCompanyIds, areAdminsUnavailable);
};

const holds = (roles: THeldRole[], companyId: string, role: ECompanyRole): boolean =>
  roles.some((held) => held.companyId === companyId && held.role === role);

/** The roles left once those of the document are taken away. */
export const listRemainingRoles = (roles: THeldRole[], removals: IRoleRemoval[]): THeldRole[] =>
  roles.filter(
    ({ companyId, role }) =>
      !removals.some((removal) => removal.company.id === companyId && removal.role === role),
  );

/** Whether a remaining role cannot stay beside the one given (3e, QT-27, QT-45.1). */
const isInTheWay = (
  given: TGivenRole,
  { companyId, role }: THeldRole,
  companies: INamedCompany[],
  dualRoleCompanyIds: string[],
): boolean => {
  if (given === Ceo) {
    return (
      role === CompanyAdmin ||
      (ACCOUNTING_ROLES.includes(role) && companies.some(({ id }) => id === companyId))
    );
  }
  return (
    role !== CompanyAdmin &&
    !(ADMINISTRATOR_EXTRA_ROLES.includes(role) && dualRoleCompanyIds.includes(companyId))
  );
};

export interface IRoleJobFacts {
  given: TGivenRole;
  account: IRecoveryAccount;
  companies: INamedCompany[];
  removals: IRoleRemoval[];
  /** Those of `removals` at an active company whose role nobody else active holds there (QT-11). */
  lastHeld: IRoleRemoval[];
  /** Read for the administrator role only: 3d says nothing of the director role (QT-48 d). */
  otherAdministratorCompanyIds: string[];
  areAdminsUnavailable: boolean;
  dualRoleCompanyIds: string[];
  roleNames: TRoleNames;
}

/** What of the document does not fit the account (3f): one group of reasons at a time. */
const findRoleRefusals = ({
  given,
  account,
  companies,
  removals,
  lastHeld,
  roleNames,
}: IRoleJobFacts): string[] => {
  const nameOf = (role: ECompanyRole): string => roleNames.get(role) ?? role;
  const holding = companies.filter(({ id }) => holds(account.roles, id, given));
  if (holding.length > 0) {
    return [ADMIN_COMMAND_TEXT.alreadyHolds(holding.map(({ name }) => name))];
  }
  const notHeld = removals.filter(({ company, role }) => !holds(account.roles, company.id, role));
  if (notHeld.length > 0) {
    return notHeld.map(({ company, role }) =>
      ADMIN_COMMAND_TEXT.removalNotHeld(nameOf(role), company.name),
    );
  }
  const blocked = removals.filter(
    (removal) =>
      lastHeld.includes(removal) ||
      (removal.role === ECompanyRole.ChiefAccountant &&
        removal.company.chiefAccountantId === account.id),
  );
  return [...new Set(blocked.map(({ role }) => nameOf(role)))].map((roleName) =>
    ADMIN_COMMAND_TEXT.notRemovable(roleName, account.name),
  );
};

/**
 * Whether the document may give the role: the reasons why not, empty when it may. One group at a
 * time, in the order chosen on 2026-12-30: 3f (the account, then the roles), 3d, 3e.
 */
export const decideRoleJob = (facts: IRoleJobFacts): string[] => {
  const { given, account, companies, removals, dualRoleCompanyIds, roleNames } = facts;
  const refusals = [
    findAccountRefusals(account, companies),
    findRoleRefusals(facts),
    findOtherAdministrators(
      companies,
      facts.otherAdministratorCompanyIds,
      facts.areAdminsUnavailable,
    ),
  ].find((reasons) => reasons.length > 0);
  if (refusals) {
    return refusals;
  }
  const left = listRemainingRoles(account.roles, removals).filter((held) =>
    isInTheWay(given, held, companies, dualRoleCompanyIds),
  );
  const names = [...new Set(left.map(({ role }) => roleNames.get(role) ?? role))];
  return names.length > 0 ? [ADMIN_COMMAND_TEXT.stillHolds(account.name, names)] : [];
};
