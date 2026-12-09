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
