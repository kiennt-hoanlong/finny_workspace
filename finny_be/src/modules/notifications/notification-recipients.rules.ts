import { ECompanyRole } from '@finny/shared';

export interface IRoleHeld {
  companyId: string;
  role: ECompanyRole;
}

export interface IControlRecipientsInput {
  subject: { id: string; roles: IRoleHeld[] };
  /** Active directors, in the order of the company codes. */
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
}

const TOLD_TO_EVERY_DIRECTOR: ReadonlySet<string> = new Set([ECompanyRole.CompanyAdmin]);
const TOLD_TO_THE_COMPANY_DIRECTOR: ReadonlySet<string> = new Set([
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Hr,
  ECompanyRole.ReportViewer,
  ECompanyRole.Cashier,
]);

/**
 * Who a control notice about a change to an account goes to (FIN-01 Bảng 3.3a). Each role the
 * person holds adds its recipients:
 * - an administrator: the directors of every company;
 * - a director: one director of another company, in the order of QT-26.1c b (Hoàn Long, then
 *   the other company with the lowest code that still has an active director), the row of
 *   Bảng 3.3a about a director;
 * - the five other roles: the director of the company, or of Hoàn Long when it has none.
 * The person never gets the notice about themselves; when that leaves nobody, the next in the
 * order of QT-46.7 b is told. Empty: the person holds none of the seven roles, or nobody is left.
 */
export const chooseControlRecipients = ({
  subject,
  directorsByCompany,
  rootCompanyId,
}: IControlRecipientsInput): string[] => {
  const others = (ids: readonly string[]): string[] => [
    ...new Set(ids.filter((id) => id !== subject.id)),
  ];
  const directorsOf = (companyId: string): readonly string[] =>
    directorsByCompany.get(companyId) ?? [];
  // QT-26.1c b: the company, Hoàn Long, then the other companies by code (the map keeps that order).
  const inDirectorOrder = (companyId: string): string[] =>
    [directorsOf(companyId), directorsOf(rootCompanyId), ...directorsByCompany.values()]
      .map(others)
      .find((ids) => ids.length > 0) ?? [];
  // Bảng 3.3a, the row about a director: the director of another company, in the same order.
  const ownDirectorships = new Set(
    subject.roles.filter(({ role }) => role === ECompanyRole.Ceo).map(({ companyId }) => companyId),
  );
  const ofOtherCompanies = (): string[] =>
    [rootCompanyId, ...directorsByCompany.keys()]
      .filter((companyId) => !ownDirectorships.has(companyId))
      .map((companyId) => others(directorsOf(companyId)))
      .find((ids) => ids.length > 0) ?? [];
  const forRole = ({ companyId, role }: IRoleHeld): readonly string[] => {
    if (TOLD_TO_EVERY_DIRECTOR.has(role)) {
      return [...directorsByCompany.values()].flat();
    }
    if (role === ECompanyRole.Ceo) {
      return ofOtherCompanies();
    }
    if (!TOLD_TO_THE_COMPANY_DIRECTOR.has(role)) {
      return [];
    }
    const own = directorsOf(companyId);
    return own.length > 0 ? own : directorsOf(rootCompanyId);
  };
  const watched = subject.roles.filter(
    ({ role }) =>
      role === ECompanyRole.Ceo ||
      TOLD_TO_EVERY_DIRECTOR.has(role) ||
      TOLD_TO_THE_COMPANY_DIRECTOR.has(role),
  );
  const [first] = watched;
  if (!first) {
    return [];
  }
  const told = others(watched.flatMap(forRole));
  return told.length > 0 ? told : inDirectorOrder(first.companyId);
};

export interface ICompanyRecipientsInput {
  companyId: string;
  /** The people the notice is about: never told (QT-46.7 a). */
  excludedIds: readonly string[];
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
}

/**
 * Who a control notice about one company goes to (Bảng 3.3a, the rows of a chief accountant, a
 * legal representative, dual roles and a department head): the director of the company; while it
 * has none, the director of the root company; while the root has none either, the directors of the
 * other companies (FIN-04 QT-35 b). Without the people the notice is about, the same order is
 * followed (QT-46.7 b). Empty: nobody is left to tell.
 */
export const chooseCompanyRecipients = ({
  companyId,
  excludedIds,
  directorsByCompany,
  rootCompanyId,
}: ICompanyRecipientsInput): string[] => {
  const excluded = new Set(excludedIds);
  const others = (ids: readonly string[]): string[] => [
    ...new Set(ids.filter((id) => !excluded.has(id))),
  ];
  const fallbacks = [
    directorsByCompany.get(companyId) ?? [],
    directorsByCompany.get(rootCompanyId) ?? [],
    [...directorsByCompany.values()].flat(),
  ];
  return fallbacks.map(others).find((ids) => ids.length > 0) ?? [];
};

export interface ICatalogueRecipientsInput {
  /** The company of the entry; `null` for one shared by the group. */
  companyId: string | null;
  /** Who made the change: never told (FIN-02 QT-84 j). */
  actorId: string;
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
}

/**
 * A change to an accounting catalogue (FIN-02 Bảng 3.1 rows 9, 10): a shared entry, the director
 * of every company; a company's own entry, its director, and while it has none the root's (FIN-04
 * QT-35 b). The director who made the change is left out, so the other company's is told (QT-84 j).
 */
export const chooseCatalogueRecipients = ({
  companyId,
  actorId,
  directorsByCompany,
  rootCompanyId,
}: ICatalogueRecipientsInput): string[] => {
  if (companyId !== null) {
    return chooseCompanyRecipients({
      companyId,
      excludedIds: [actorId],
      directorsByCompany,
      rootCompanyId,
    });
  }
  return [...new Set([...directorsByCompany.values()].flat())].filter((id) => id !== actorId);
};

export interface ICompanyStatusRecipientsInput {
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  /** The active holders of the chief accountant role at the company. */
  chiefAccountantIds: readonly string[];
}

/**
 * A company deactivated or reactivated (Bảng 3.3a, QT-16.1 d): the directors of every company,
 * and whoever holds the chief accountant role at that company (FIN-04 v1.28 B5-37). Without an
 * active chief accountant, the director of the company is told, who already is.
 */
export const chooseCompanyStatusRecipients = ({
  directorsByCompany,
  chiefAccountantIds,
}: ICompanyStatusRecipientsInput): string[] => [
  ...new Set([...[...directorsByCompany.values()].flat(), ...chiefAccountantIds]),
];

export interface IRoleRecipientsInput {
  /** The companies the message is for, to the holders of the role at each. */
  companyIds: readonly string[];
  /** The active holders of the role, by company. */
  holdersByCompany: ReadonlyMap<string, readonly string[]>;
  /** The active CEOs, by company. */
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
}

/**
 * FIN-04 QT-44: a message to the holders of a role at a company, a chief accountant's for one,
 * goes to every active holder there. A company with nobody left in the role sends it to its CEO,
 * chosen as QT-35 b chooses: the company's own, or the root company's when it has none. One
 * message a person, however many of the companies name them.
 */
export const chooseRoleRecipients = ({
  companyIds,
  holdersByCompany,
  directorsByCompany,
  rootCompanyId,
}: IRoleRecipientsInput): string[] => {
  const directorsOf = (companyId: string): readonly string[] =>
    directorsByCompany.get(companyId) ?? [];
  const forCompany = (companyId: string): readonly string[] => {
    const holders = holdersByCompany.get(companyId) ?? [];
    if (holders.length > 0) {
      return holders;
    }
    const own = directorsOf(companyId);
    return own.length > 0 ? own : directorsOf(rootCompanyId);
  };
  return [...new Set(companyIds.flatMap(forCompany))];
};
