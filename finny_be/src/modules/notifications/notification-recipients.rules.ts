import { ECompanyRole } from '@finny/shared';

export interface IRoleHeld {
  companyId: string;
  role: ECompanyRole;
}

export interface IControlRecipientsInput {
  subject: { id: string; roles: IRoleHeld[] };
  directorsByCompany: ReadonlyMap<string, readonly string[]>;
  rootCompanyId: string;
}

const TOLD_TO_EVERY_DIRECTOR: ReadonlySet<string> = new Set([
  ECompanyRole.CompanyAdmin,
  ECompanyRole.Ceo,
]);
const TOLD_TO_THE_COMPANY_DIRECTOR: ReadonlySet<string> = new Set([
  ECompanyRole.Accountant,
  ECompanyRole.ChiefAccountant,
  ECompanyRole.Hr,
  ECompanyRole.ReportViewer,
  ECompanyRole.Cashier,
]);

/**
 * Who a control notice about a change to an account goes to (FIN-01 Bảng 3.3a, the row of a
 * changed email, which a reissued temporary password follows). Each role the person holds adds
 * its recipients: the directors of every company for an administrator or a director, the director
 * of the company (or of the root company when it has none) for the five other roles. The person
 * never gets the notice about themselves; when that leaves nobody, the next in the order of
 * QT-46.7 b is told. Empty: the person holds none of the seven roles, or nobody is left to tell.
 */
export const chooseControlRecipients = ({
  subject,
  directorsByCompany,
  rootCompanyId,
}: IControlRecipientsInput): string[] => {
  const everyDirector = [...directorsByCompany.values()].flat();
  const directorsOf = (companyId: string): readonly string[] =>
    directorsByCompany.get(companyId) ?? [];
  const forRole = ({ companyId, role }: IRoleHeld): readonly string[] => {
    if (TOLD_TO_EVERY_DIRECTOR.has(role)) {
      return everyDirector;
    }
    if (!TOLD_TO_THE_COMPANY_DIRECTOR.has(role)) {
      return [];
    }
    const own = directorsOf(companyId);
    return own.length > 0 ? own : directorsOf(rootCompanyId);
  };
  const isWatched = subject.roles.some(
    ({ role }) => TOLD_TO_EVERY_DIRECTOR.has(role) || TOLD_TO_THE_COMPANY_DIRECTOR.has(role),
  );
  if (!isWatched) {
    return [];
  }
  const others = (ids: readonly string[]): string[] => [
    ...new Set(ids.filter((id) => id !== subject.id)),
  ];
  const fallbacks = [
    subject.roles.flatMap(forRole),
    subject.roles.flatMap(({ companyId }) => directorsOf(companyId)),
    directorsOf(rootCompanyId),
    everyDirector,
  ];
  return fallbacks.map(others).find((ids) => ids.length > 0) ?? [];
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
