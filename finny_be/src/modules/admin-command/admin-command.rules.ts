import {
  ECompanyRole,
  findRoleConflict,
  IHeldRole,
  isRoleRefusal,
  ROLE_ORIGINAL_NAMES,
} from '@finny/shared';
import { ADMIN_COMMAND_TEXT } from './admin-command.report';

export interface INamedCompany {
  id: string;
  code: string;
  name: string;
}

/** One form for text typed by hand: Unicode NFC, trimmed, inner spaces and line breaks collapsed. */
export const tidyText = (text: string): string => text.normalize('NFC').trim().replace(/\s+/g, ' ');

const composeKey = (text: string): string => tidyText(text).toLocaleLowerCase('vi');

/** Two spellings of one document number share a key, so a document is used once (QT-48b c). */
export const composeDocumentKey = composeKey;

/** 3b: neither who runs the command nor who signed may be who the document is about. By name. */
export const findPeopleClash = (
  { runBy, signedBy }: { runBy: string; signedBy: string },
  accountName: string,
): string[] => {
  const target = composeKey(accountName);
  return [
    ...(composeKey(runBy) === target ? [ADMIN_COMMAND_TEXT.runnerIsTarget] : []),
    ...(composeKey(signedBy) === target ? [ADMIN_COMMAND_TEXT.signerIsTarget] : []),
  ];
};

/** What every job asks of the person the document is about, against the companies it names. */
interface ITargetFacts {
  hasResigned: boolean;
  /** Those the document names. */
  companies: INamedCompany[];
  resigningCompanyIds: string[];
}

/** What the two jobs for an administrator who cannot sign in read (QT-48 b, 3d). */
export interface IReissueFacts extends ITargetFacts {
  isLocked: boolean;
  administratorCompanyIds: string[];
  otherAdministratorCompanyIds: string[];
  /** The document says the other administrators forgot their password or are long absent. */
  areAdminsUnavailable: boolean;
}

export interface IUnlockFacts extends IReissueFacts {
  isEmergencyLocked: boolean;
}

export interface ICeoAssignmentFacts extends ITargetFacts {
  accountName: string;
  isLocked: boolean;
  /** Every role the person holds, at every company. */
  held: IHeldRole[];
  /** The display names of the roles (QT-24). */
  roleNames: ReadonlyMap<ECompanyRole, string>;
}

/** 3f: resigned everywhere, or a last working day recorded at a named company (QT-43.4, QT-43.7 b). */
const isLeaving = ({ hasResigned, companies, resigningCompanyIds }: ITargetFacts): boolean =>
  hasResigned || companies.some(({ id }) => resigningCompanyIds.includes(id));

/** The administrator role at every named company (QT-48a c; US-15 question 2). */
const findMissingRole = ({ companies, administratorCompanyIds }: IReissueFacts): string[] => {
  const without = companies.filter(({ id }) => !administratorCompanyIds.includes(id));
  return without.length > 0
    ? [ADMIN_COMMAND_TEXT.notAdministrator(without.map(({ name }) => name))]
    : [];
};

/** 3d: a company where another active administrator can do it on screen, unless the document says why not. */
const findOtherAdministrators = ({
  companies,
  otherAdministratorCompanyIds,
  areAdminsUnavailable,
}: IReissueFacts): string[] =>
  areAdminsUnavailable
    ? []
    : companies
        .filter(({ id }) => otherAdministratorCompanyIds.includes(id))
        .map(({ code }) => ADMIN_COMMAND_TEXT.otherAdministrator(code));

/** The first group of reasons that is not empty, in the order of the arguments. */
const firstOf = (...groups: (() => string[])[]): string[] => {
  for (const group of groups) {
    const reasons = group();
    if (reasons.length > 0) {
      return reasons;
    }
  }
  return [];
};

/**
 * Whether the document may unlock the account: the reasons why not, empty when it may. One group
 * at a time: 3f, a resignation, which holds against an emergency lock too (QT-10 f); the account is
 * not locked; its owner is no administrator (QT-48a c); 3d, another administrator can do it. The
 * last two are not asked of an emergency lock, which nothing else opens (QT-10a e, QT-48 d).
 */
export const decideUnlock = (facts: IUnlockFacts): string[] =>
  firstOf(
    () => (isLeaving(facts) ? [ADMIN_COMMAND_TEXT.resigned] : []),
    () => (facts.isLocked ? [] : [ADMIN_COMMAND_TEXT.notLocked]),
    () => (facts.isEmergencyLocked ? [] : findMissingRole(facts)),
    () => (facts.isEmergencyLocked ? [] : findOtherAdministrators(facts)),
  );

/**
 * Whether the document may give a new temporary password to an administrator who forgot theirs
 * (QT-48a c): 3f, a resignation; 3f, a locked account, which the job unlock opens; the
 * administrator role at every named company; 3d.
 */
export const decideReissue = (facts: IReissueFacts): string[] =>
  firstOf(
    () => (isLeaving(facts) ? [ADMIN_COMMAND_TEXT.resigned] : []),
    () => (facts.isLocked ? [ADMIN_COMMAND_TEXT.locked] : []),
    () => findMissingRole(facts),
    () => findOtherAdministrators(facts),
  );

const { Ceo } = ECompanyRole;

/**
 * 3e for the director role: the roles held that the director role may not join, as the "Gán vai
 * trò" dialog judges a pair: the administrator role anywhere (QT-45.1 b), an accounting role at
 * the same company (QT-27 c). Each held role is put against the new one alone, so that all of
 * them are named, in the order of the nine roles.
 */
const findRolesInTheWay = ({ held, companies }: ICeoAssignmentFacts): ECompanyRole[] => {
  const isInTheWay = (role: IHeldRole): boolean =>
    companies.some(({ id }) => {
      const conflict = findRoleConflict({
        companyId: id,
        isDualRoleAllowed: false,
        dualRoleCompanyIds: [],
        held: [role],
        requested: [Ceo],
      });
      return conflict !== null && isRoleRefusal(conflict);
    });
  const inTheWay = new Set(held.filter(isInTheWay).map(({ role }) => role));
  return Object.values(ECompanyRole).filter((role) => inTheWay.has(role));
};

/**
 * Whether the document may give the director role at every company it names (QT-48 d asks no
 * condition of QT-48 b): 3f, a resignation; 3f, a locked account; 3f, the role held already at a
 * named company; 3e, a role it may not join.
 */
export const decideCeoAssignment = (facts: ICeoAssignmentFacts): string[] =>
  firstOf(
    () => (isLeaving(facts) ? [ADMIN_COMMAND_TEXT.resigned] : []),
    () => (facts.isLocked ? [ADMIN_COMMAND_TEXT.locked] : []),
    () => {
      const holding = facts.companies.filter(({ id }) =>
        facts.held.some(({ companyId, role }) => companyId === id && role === Ceo),
      );
      return holding.length > 0
        ? [ADMIN_COMMAND_TEXT.alreadyHolds(holding.map(({ name }) => name))]
        : [];
    },
    () => {
      const roles = findRolesInTheWay(facts);
      return roles.length > 0
        ? [
            ADMIN_COMMAND_TEXT.stillHolds(
              facts.accountName,
              roles.map((role) => facts.roleNames.get(role) ?? ROLE_ORIGINAL_NAMES[role]),
            ),
          ]
        : [];
    },
  );
