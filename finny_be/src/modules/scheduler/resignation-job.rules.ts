import { ECompanyRole } from '@finny/shared';

/** A role held at a company. */
export interface IHeldRole {
  companyId: string;
  role: string;
}

/** What the 00:00 job knows of one person whose records just turned resigned. */
export interface IPersonFacts {
  userId: string;
  /** Any record still working, at any company, an inactive one included (QT-43.4 b). */
  hasWorkingRecord: boolean;
  isLocked: boolean;
  /** The companies of the records that just turned resigned. */
  resignedCompanyIds: readonly string[];
  /** Every role the person holds, at every company. */
  roles: readonly IHeldRole[];
  /** Active holders of the role at the company other than this person. */
  otherActiveHolders: (companyId: string, role: string) => number;
  /** Who stands as chief accountant of the company (QT-38). */
  chiefAccountantOf: (companyId: string) => string | null;
  activeCompanyIds: readonly string[];
}

export interface IPersonOutcome {
  /** QT-43.2: no working record left, and the account is not locked yet. */
  lock: boolean;
  /** QT-43.2a b: the roles at the companies just left. */
  rolesToRemove: IHeldRole[];
  /** QT-43.2a b c: those the last-holder rules keep; the administrators are told. */
  rolesKept: IHeldRole[];
  /** QT-43.2c: active companies left without an active administrator or director. */
  lostAdministratorAt: string[];
  lostCeoAt: string[];
}

/** The roles a company always keeps an active holder of (QT-11 a b). */
const GUARDED_ROLES: readonly string[] = [ECompanyRole.CompanyAdmin, ECompanyRole.Ceo];

/**
 * Stage three of the 00:00 job for one person (QT-43.2 to QT-43.2c). Someone with no working record
 * left is locked, whatever roles they hold: they are no longer active, so the last-holder rule does
 * not stop it (QT-11 e), and the companies it leaves without an administrator or director are
 * named. Someone still working elsewhere keeps the account and loses the roles of the companies
 * just left, but not the last administrator or director role, nor the chief accountant role of the
 * person standing as chief accountant there.
 */
export const decidePersonOutcome = (facts: IPersonFacts): IPersonOutcome => {
  if (!facts.hasWorkingRecord) {
    const lostAt = (role: ECompanyRole): string[] => [
      ...new Set(
        facts.roles
          .filter(
            (held) =>
              held.role === role &&
              facts.activeCompanyIds.includes(held.companyId) &&
              facts.otherActiveHolders(held.companyId, held.role) === 0,
          )
          .map(({ companyId }) => companyId),
      ),
    ];
    return {
      lock: !facts.isLocked,
      rolesToRemove: [],
      rolesKept: [],
      lostAdministratorAt: lostAt(ECompanyRole.CompanyAdmin),
      lostCeoAt: lostAt(ECompanyRole.Ceo),
    };
  }
  const left = facts.roles.filter(({ companyId }) => facts.resignedCompanyIds.includes(companyId));
  const isKept = ({ companyId, role }: IHeldRole): boolean =>
    (GUARDED_ROLES.includes(role) &&
      facts.activeCompanyIds.includes(companyId) &&
      facts.otherActiveHolders(companyId, role) === 0) ||
    (role === ECompanyRole.ChiefAccountant && facts.chiefAccountantOf(companyId) === facts.userId);
  return {
    lock: false,
    rolesToRemove: left.filter((held) => !isKept(held)),
    rolesKept: left.filter(isKept),
    lostAdministratorAt: [],
    lostCeoAt: [],
  };
};
