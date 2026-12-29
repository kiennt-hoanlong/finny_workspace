import { findCompanyName, useSessionQuery, useWorkingCompaniesQuery } from '@/features/auth';

import type { IPartnerCodeChange } from '@finny/shared';

/** The company of a request as "Đề nghị chờ tôi duyệt" names it, for the sentence about it. */
export const useRequestCompanyName = (company: IPartnerCodeChange['company']): string => {
  const activeCompany = useSessionQuery().data?.activeCompany ?? null;
  const { data: companies = [] } = useWorkingCompaniesQuery(activeCompany !== null);
  return findCompanyName(company, companies);
};
