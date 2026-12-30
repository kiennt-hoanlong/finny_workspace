import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import { findCompanyName } from '@/features/auth';
import { getVnDaysSince } from '@/lib';

import { EPendingApprovalKind } from './config';

import type { IPartnerCodeChange, IPendingApprovalRow, IWorkingCompany } from '@finny/shared';

import type {
  IApprovalCompany,
  IPendingApprovalFilter,
  IPendingCodeChange,
  IPendingPayrollApproval,
  TPendingApproval,
} from './types';

interface IApprovalSources {
  payroll: IPendingApprovalRow[];
  codeChanges: IPartnerCodeChange[];
  /** The companies of the header. */
  companies: IWorkingCompany[];
}

type TNameCompany = (company: IApprovalCompany) => IApprovalCompany;

/** Only the name comes from the header's list: the request says whether its company is active. */
const nameCompaniesAs =
  (companies: IWorkingCompany[]): TNameCompany =>
  ({ id, name, isActive }) => ({ id, name: findCompanyName({ id, name }, companies), isActive });

const toPayrollApproval = (
  { company, submittedAt, ...row }: IPendingApprovalRow,
  nameCompany: TNameCompany,
): IPendingPayrollApproval => ({
  id: row.id,
  company: nameCompany(company),
  submittedBy: row.submittedBy,
  submittedAt: new Date(submittedAt),
  daysWaiting: row.daysWaiting,
  employee: row.employee,
  isMissingFile: row.isMissingFile,
  kind: EPendingApprovalKind.PayrollAccount,
});

const toCodeChangeApproval = (
  { id, company, partner, oldCode, newCode, submittedBy, submittedAt }: IPartnerCodeChange,
  nameCompany: TNameCompany,
): IPendingCodeChange => ({
  kind: EPendingApprovalKind.PartnerCode,
  id,
  company: nameCompany(company),
  submittedBy: submittedBy.name,
  submittedAt: new Date(submittedAt),
  // The API of the code changes does not count the days, unlike the payroll one.
  daysWaiting: getVnDaysSince(new Date(submittedAt)),
  oldCode,
  newCode,
  partnerName: partner.name,
});

const compareText = (a: string, b: string): number => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/** Requests sent at the same moment go by kind, then by id: the order never depends on the read. */
const compareApprovals = (a: TPendingApproval, b: TPendingApproval): number =>
  a.submittedAt.getTime() - b.submittedAt.getTime() ||
  compareText(b.kind, a.kind) ||
  compareText(a.id, b.id);

/** Bảng 3.8: every request waiting for the user, oldest first whatever its kind. */
export const mergePendingApprovals = ({
  payroll,
  codeChanges,
  companies,
}: IApprovalSources): TPendingApproval[] => {
  const nameCompany = nameCompaniesAs(companies);
  return [
    ...payroll.map((row) => toPayrollApproval(row, nameCompany)),
    ...codeChanges.map((change) => toCodeChangeApproval(change, nameCompany)),
  ].sort(compareApprovals);
};

export const filterPendingApprovals = (
  rows: TPendingApproval[],
  { kind, companyId, isMissingFile }: IPendingApprovalFilter,
): TPendingApproval[] =>
  rows.filter(
    (row) =>
      (kind === null || row.kind === kind) &&
      (companyId === null || row.company.id === companyId) &&
      (!isMissingFile || (row.kind === EPendingApprovalKind.PayrollAccount && row.isMissingFile)),
  );

/** The companies the rows belong to, each one once. */
export const getApprovalCompanies = (rows: TPendingApproval[]): IApprovalCompany[] => [
  ...new Map(rows.map(({ company }) => [company.id, company])).values(),
];

/** The rows of a page. A page past the last one, or before the first, is the nearest there is. */
export const getApprovalPage = (
  rows: TPendingApproval[],
  askedPage: number,
): { page: number; items: TPendingApproval[] } => {
  const lastPage = Math.max(1, Math.ceil(rows.length / ADMIN_LIST_PAGE_SIZE));
  const page = Math.min(Math.max(1, askedPage), lastPage);
  const start = (page - 1) * ADMIN_LIST_PAGE_SIZE;
  return { page, items: rows.slice(start, start + ADMIN_LIST_PAGE_SIZE) };
};
