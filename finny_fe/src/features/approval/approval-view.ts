import { APPROVAL_FILTER_ALL } from './search-params';

import type { IApprovalRequest } from '@finny/shared';

interface IApprovalFilter {
  company: string;
  status: string;
}

/** The requests the two filters of the screen keep (Figma 736:321965), in the order read. */
export const filterApprovals = (
  rows: readonly IApprovalRequest[],
  { company, status }: IApprovalFilter,
): IApprovalRequest[] =>
  rows.filter(
    (row) =>
      (company === APPROVAL_FILTER_ALL || row.company?.id === company) &&
      (status === APPROVAL_FILTER_ALL || row.status === status),
  );

/** The companies the requests are about, each once, for the company filter. */
export const getApprovalCompanies = (
  rows: readonly IApprovalRequest[],
): { id: string; name: string }[] =>
  [
    ...new Map(
      rows.flatMap(({ company }) => (company ? [[company.id, company.name] as const] : [])),
    ).entries(),
  ].map(([id, name]) => ({ id, name }));
